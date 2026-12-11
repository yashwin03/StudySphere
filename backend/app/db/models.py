from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    name: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        index=True,
        nullable=False,
    )

    password_hash: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    university: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    college: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    branch: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    semester: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    conversations: Mapped[list["Conversation"]] = relationship(
        "Conversation",
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class Resource(Base):
    __tablename__ = "resources"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    title: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    file_name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    file_path: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    file_type: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    subject: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    semester: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    university: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    college: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    branch: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    # Deferred: full document text can be megabytes; only load it when used
    # (study prompts), not for every row of a library listing.
    extracted_text: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
        deferred=True,
    )

    uploader_id: Mapped[int] = mapped_column(
        Integer,
        index=True,
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    # The column has no database-level foreign key (existing tables can't be
    # altered without migrations), so the join is declared explicitly.
    uploader: Mapped["User | None"] = relationship(
        "User",
        primaryjoin="foreign(Resource.uploader_id) == User.id",
        viewonly=True,
        lazy="joined",
    )

    @property
    def uploader_name(self) -> str | None:
        return self.uploader.name if self.uploader else None


# ---------------------------------------------------------------------------
# Conversation models
# ---------------------------------------------------------------------------

class Conversation(Base):
    """
    A persistent multi-turn study conversation owned by a single user.

    resource_id = NULL  -> general cross-library conversation
    resource_id = <int> -> scoped to one specific resource
    """

    __tablename__ = "conversations"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    # NULL = general; integer = resource-scoped conversation.
    resource_id: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    # Auto-populated from first question (truncated to 160 chars).
    title: Mapped[str | None] = mapped_column(
        String(200),
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
        nullable=False,
    )

    user: Mapped["User"] = relationship("User", back_populates="conversations")
    messages: Mapped[list["ChatMessage"]] = relationship(
        "ChatMessage",
        back_populates="conversation",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="ChatMessage.created_at",
    )

    __table_args__ = (
        Index("ix_conversations_user_id", "user_id"),
        Index("ix_conversations_resource_id", "resource_id"),
        Index("ix_conversations_updated_at", "updated_at"),
    )


class ChatMessage(Base):
    """
    A single turn in a Conversation.

    role is constrained to 'user' or 'assistant' at the application layer.
    content is untrusted text -- never promoted to system-level instructions.
    """

    __tablename__ = "chat_messages"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    conversation_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("conversations.id", ondelete="CASCADE"),
        nullable=False,
    )

    role: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    content: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    conversation: Mapped["Conversation"] = relationship(
        "Conversation",
        back_populates="messages",
    )

    __table_args__ = (
        Index("ix_chat_messages_conversation_id", "conversation_id"),
        Index("ix_chat_messages_created_at", "created_at"),
    )


# ---------------------------------------------------------------------------
# Study Note model
# ---------------------------------------------------------------------------

class StudyNote(Base):
    """
    A persistent study note created by a user, optionally linked to a
    conversation or academic resource.
    """

    __tablename__ = "study_notes"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    # Optional origin references
    conversation_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("conversations.id", ondelete="SET NULL"),
        nullable=True,
    )

    resource_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("resources.id", ondelete="SET NULL"),
        nullable=True,
    )

    title: Mapped[str] = mapped_column(
        String(200),
        nullable=False,
    )

    content: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    pinned: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
        server_default="false",
    )

    # JSON-encoded list of tag strings, e.g. '["DBMS","Exam Prep"]'
    tags: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
        nullable=False,
    )

    # Relationships
    user: Mapped["User"] = relationship("User")
    conversation: Mapped["Conversation | None"] = relationship("Conversation")
    resource: Mapped["Resource | None"] = relationship("Resource")

    __table_args__ = (
        Index("ix_study_notes_user_id", "user_id"),
        Index("ix_study_notes_conversation_id", "conversation_id"),
        Index("ix_study_notes_resource_id", "resource_id"),
        Index("ix_study_notes_updated_at", "updated_at"),
    )


# ---------------------------------------------------------------------------
# Bookmark model
# ---------------------------------------------------------------------------

class Bookmark(Base):
    """
    A user's bookmark on a resource.
    One bookmark per (user, resource) — enforced by unique constraint.
    Cascade-deleted when either the user or the resource is removed.
    """

    __tablename__ = "bookmarks"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    resource_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("resources.id", ondelete="CASCADE"),
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    # Relationships
    user: Mapped["User"] = relationship("User")
    resource: Mapped["Resource"] = relationship("Resource")

    __table_args__ = (
        UniqueConstraint("user_id", "resource_id", name="uq_bookmark_user_resource"),
        Index("ix_bookmarks_user_id", "user_id"),
        Index("ix_bookmarks_resource_id", "resource_id"),
    )


# ---------------------------------------------------------------------------
# Collection models
# ---------------------------------------------------------------------------

class Collection(Base):
    """
    A student's private collection of academic resources (e.g. Midterms, Finals).
    """

    __tablename__ = "collections"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    title: Mapped[str] = mapped_column(
        String(200),
        nullable=False,
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
        nullable=False,
    )

    # Relationships
    user: Mapped["User"] = relationship("User")
    items: Mapped[list["CollectionItem"]] = relationship(
        "CollectionItem",
        back_populates="collection",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    __table_args__ = (
        Index("ix_collections_user_id", "user_id"),
        Index("ix_collections_updated_at", "updated_at"),
    )


class CollectionItem(Base):
    """
    A single resource inside a Collection.
    Unique constraint on (collection_id, resource_id).
    """

    __tablename__ = "collection_items"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    collection_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("collections.id", ondelete="CASCADE"),
        nullable=False,
    )

    resource_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("resources.id", ondelete="CASCADE"),
        nullable=False,
    )

    added_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    # Relationships
    collection: Mapped["Collection"] = relationship(
        "Collection",
        back_populates="items",
    )
    resource: Mapped["Resource"] = relationship("Resource")

    __table_args__ = (
        UniqueConstraint("collection_id", "resource_id", name="uq_collection_resource"),
        Index("ix_collection_items_collection_id", "collection_id"),
        Index("ix_collection_items_resource_id", "resource_id"),
    )