"""
Study Prompt Generator

Generates a comprehensive, ready-to-use study prompt from a resource's full
extracted text. The output prompt is designed to be pasted into any major LLM
(ChatGPT, Claude, Gemini) and instantly convert it into a personalized tutor
for that specific document.

Design decisions:
  - Uses the FULL extracted_text from the database record (no FAISS search).
  - For large documents (> CHUNK_THRESHOLD chars), splits into sections and
    generates section summaries, then combines them into the final prompt.
  - Raises HTTPException(503) on any LLM failure — NO mock/fake responses.
  - Uses a dedicated system instruction (NOT the RAG grounding instruction).
"""

from __future__ import annotations

import logging
import textwrap

from fastapi import HTTPException, status

from app.core.config import settings

logger = logging.getLogger(__name__)

# Documents shorter than this threshold are fed whole.
# ~80 000 chars ≈ 20 000 tokens (well within Gemini 2.0 Flash 1M context window).
_FULL_TEXT_THRESHOLD = 80_000

# Section size for large document chunking.
_SECTION_SIZE = 18_000

# System instruction for the meta-prompt generator (completely separate from RAG).
_PROMPT_GENERATOR_INSTRUCTION = (
    "You are an expert educational consultant who specializes in creating "
    "highly effective, structured study prompts for university students. "
    "Your task is to read provided document content and generate a comprehensive "
    "master study prompt that a student can paste into any AI assistant to get "
    "personalized tutoring on that specific document. "
    "Be precise, educational, and actionable. Do not add pleasantries or filler."
)


def _get_gemini_client():
    """
    Initialise a Gemini model client specifically for prompt generation.
    Raises HTTPException(503) if the API key is missing or import fails.
    """
    if not settings.LLM_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "AI features are not configured. "
                "Set the LLM_API_KEY environment variable to enable Study Prompt Generation."
            ),
        )

    try:
        import google.generativeai as genai  # type: ignore
        genai.configure(api_key=settings.LLM_API_KEY)
        return genai.GenerativeModel(
            model_name=settings.LLM_MODEL,
            system_instruction=_PROMPT_GENERATOR_INSTRUCTION,
        )
    except ImportError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "google-generativeai package is not installed. "
                "Run: pip install google-generativeai"
            ),
        )


def _summarize_section(model, section_text: str, section_index: int) -> str:
    """
    Ask the LLM to summarize one text section for large-document handling.
    Raises HTTPException(503) on failure.
    """
    prompt = (
        f"=== DOCUMENT SECTION {section_index} ===\n"
        f"{section_text}\n"
        "=== END OF SECTION ===\n\n"
        "Summarize the key concepts, definitions, formulas, and learning points "
        "from this section in detail. Preserve all technical terms exactly. "
        "This summary will be used to generate a study guide, so be comprehensive."
    )
    try:
        response = model.generate_content(prompt)
        return response.text.strip()
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Section summary failed for section %d: %s", section_index, exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"AI provider failed while processing document section {section_index}. Please try again.",
        )


def _split_into_sections(text: str, section_size: int = _SECTION_SIZE) -> list[str]:
    """Split text into sections of approximately section_size characters, breaking at newlines."""
    sections = []
    start = 0
    while start < len(text):
        end = start + section_size
        if end < len(text):
            # Try to break at a newline boundary
            newline_pos = text.rfind("\n", start, end)
            if newline_pos > start:
                end = newline_pos
        sections.append(text[start:end].strip())
        start = end
    return [s for s in sections if s]


def _build_master_prompt(document_content: str, resource_title: str) -> str:
    """
    Build the final study prompt generation request sent to the LLM.
    """
    return textwrap.dedent(f"""
        I need you to generate a comprehensive, structured MASTER STUDY PROMPT for the following academic document.

        Document Title: "{resource_title}"

        === DOCUMENT CONTENT ===
        {document_content}
        === END OF DOCUMENT CONTENT ===

        Generate a master study prompt that a student can paste into any AI assistant (ChatGPT, Claude, Gemini) to get expert tutoring on this document. The prompt must include ALL of the following sections clearly labeled:

        1. **ROLE**: Define the AI as a specialized tutor for this exact document/subject.
        2. **LEARNING OBJECTIVES**: List the key concepts and skills a student should master from this document.
        3. **DOCUMENT ANALYSIS**: Identify the main topics, subtopics, and important terms from the document.
        4. **TEACHING STYLE**: Specify how the AI should teach (examples, analogies, Socratic questioning).
        5. **INTERACTIVE LEARNING**: Include instructions for the AI to ask comprehension check questions.
        6. **EXAM PREPARATION**: Instructions for generating practice questions, MCQs, and short-answer questions based on the document.
        7. **DEEP UNDERSTANDING MODE**: Instructions for the AI to explain complex concepts step-by-step.
        8. **SOURCE RESTRICTION**: Instruct the AI to only answer from the provided document content.
        9. **DOCUMENT CONTENT**: The actual summarized/structured content of the document embedded in the prompt.

        Make the prompt immediately usable — a student should be able to copy it and paste it into any AI assistant to start studying right away. Format it professionally with clear section headers.
    """).strip()


def generate_study_prompt(extracted_text: str, resource_title: str) -> str:
    """
    Generate a comprehensive study prompt from a document's extracted text.

    Args:
        extracted_text: The full extracted text content from the resource DB record.
        resource_title: The title of the resource (used in the prompt).

    Returns:
        A formatted study prompt string ready to paste into any LLM.

    Raises:
        HTTPException(503): If the LLM API key is missing, import fails, or the provider errors.
        HTTPException(422): If extracted_text is empty.
    """
    if not extracted_text or not extracted_text.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                "This document has no extracted text content. "
                "Only PDF resources with extractable text can generate study prompts. "
                "Try uploading a text-based PDF."
            ),
        )

    model = _get_gemini_client()
    char_count = len(extracted_text)

    if char_count <= _FULL_TEXT_THRESHOLD:
        # Small document: use the full text directly
        logger.info(
            "Generating study prompt for '%s' using full text (%d chars).",
            resource_title,
            char_count,
        )
        master_prompt_request = _build_master_prompt(extracted_text, resource_title)
    else:
        # Large document: chunk into sections, summarize each, then combine
        logger.info(
            "Document '%s' is large (%d chars). Chunking into sections for summarization.",
            resource_title,
            char_count,
        )
        sections = _split_into_sections(extracted_text)
        logger.info("Split into %d sections.", len(sections))

        summaries = []
        for i, section in enumerate(sections, start=1):
            summary = _summarize_section(model, section, i)
            summaries.append(f"[Section {i} Summary]\n{summary}")

        combined_summary = "\n\n".join(summaries)
        logger.info("All %d section summaries generated. Building master prompt.", len(sections))
        master_prompt_request = _build_master_prompt(combined_summary, resource_title)

    # Final generation call: produce the formatted study prompt
    try:
        response = model.generate_content(master_prompt_request)
        return response.text.strip()
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Final study prompt generation failed for '%s': %s", resource_title, exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "The AI provider encountered an error while generating the study prompt. "
                "Please try again in a moment."
            ),
        )
