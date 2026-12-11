import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api/v1';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attach JWT Token if available
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('studysphere_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Clear the session and send the user to the login page.
const handleUnauthorized = () => {
  localStorage.removeItem('studysphere_token');
  localStorage.removeItem('studysphere_user');
  if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
    window.location.href = '/login';
  }
};

// Turn a FastAPI error body into one readable sentence.
export const apiErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const text = detail.map((item) => item?.msg?.replace(/^Value error, /, '')).filter(Boolean).join(' ');
    if (text) return text;
  }
  return fallback;
};

// Response Interceptor: Handle global errors (e.g., 401 Unauthorized)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      handleUnauthorized();
    }
    return Promise.reject(error);
  }
);

// Authentication API Services
export const authService = {
  login: async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    return response.data;
  },
  register: async (name, email, password) => {
    const response = await api.post('/auth/register', { name, email, password });
    return response.data;
  },
  getProfile: async () => {
    const response = await api.get('/users/me');
    return response.data;
  },
  updateProfile: async (profileData) => {
    const response = await api.patch('/users/me', profileData);
    return response.data;
  },
};

// Resource API Services
export const resourceService = {
  getResources: async (filters = {}) => {
    const params = {};
    if (filters.subject) params.subject = filters.subject;
    if (filters.semester) params.semester = filters.semester;
    if (filters.university) params.university = filters.university;
    if (filters.college) params.college = filters.college;
    if (filters.branch) params.branch = filters.branch;

    const response = await api.get('/resources/', { params });
    return response.data;
  },

  getResource: async (id) => {
    const response = await api.get(`/resources/${id}`);
    return response.data;
  },

  uploadResource: async (formData, onUploadProgress) => {
    // Delete Content-Type so Axios lets the browser set multipart/form-data
    // with the correct boundary automatically.
    const response = await api.post('/resources/', formData, {
      headers: { 'Content-Type': undefined },
      onUploadProgress,
    });
    return response.data;
  },

  // Semantic search: returns { query, results: [{ resource_id, title, chunk, score }] }
  searchResources: async (query, topK = 10) => {
    const payload = { query, top_k: topK };
    const response = await api.post('/search/', payload);
    return response.data;
  },

  deleteResource: async (id) => {
    const response = await api.delete(`/resources/${id}`);
    return response.data;
  },

  fetchResourceBlob: async (id) => {
    const response = await api.get(`/resources/${id}/download`, {
      params: { inline: true },
      responseType: 'blob',
      headers: {
        Accept: 'application/pdf, application/octet-stream, */*',
      },
    });
    return response.data;
  },

  downloadResource: async (id, fileName) => {
    const response = await api.get(`/resources/${id}/download`, {
      responseType: 'blob',
    });

    const blob = response.data;
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || `resource_${id}`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },
};

// AI Study Assistant Chat Services
export const chatService = {
  ask: async ({ question, resource_id = null, top_k = 5 }) => {
    const payload = {
      question: question.trim(),
      top_k: Number(top_k) || 5,
    };
    if (resource_id !== null && resource_id !== undefined && resource_id !== '') {
      payload.resource_id = Number(resource_id);
    }
    const response = await api.post('/chat/', payload);
    // Backend returns { question, answer, sources: [{ resource_id, score }] }
    return response.data;
  },
};

// Multi-Turn Conversation API Services
export const conversationService = {
  createConversation: async (resourceId = null) => {
    const payload = {
      resource_id: resourceId !== null && resourceId !== undefined ? Number(resourceId) : null,
    };
    const response = await api.post('/conversations/', payload);
    return response.data;
  },

  getConversations: async () => {
    const response = await api.get('/conversations/');
    return response.data;
  },

  getConversation: async (conversationId) => {
    const response = await api.get(`/conversations/${conversationId}`);
    return response.data;
  },

  sendMessage: async (conversationId, question) => {
    const payload = { question: question.trim() };
    const response = await api.post(`/conversations/${conversationId}/messages/`, payload);
    return response.data;
  },

  sendMessageStream: async (
    conversationId,
    question,
    { onSources, onToken, onComplete, onError, signal } = {}
  ) => {
    const token = localStorage.getItem('studysphere_token');
    const response = await fetch(`${API_URL}/conversations/${conversationId}/messages/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
      },
      body: JSON.stringify({ question: question.trim() }),
      signal,
    });

    if (response.status === 401) {
      handleUnauthorized();
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ detail: 'Streaming failed' }));
      const err = new Error(errorData.detail || 'Streaming failed');
      err.response = { status: response.status, data: errorData };
      throw err;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() || '';

      for (const eventBlock of events) {
        if (!eventBlock.trim()) continue;

        let eventType = 'token';
        let eventDataRaw = '';

        const lines = eventBlock.split('\n');
        for (const line of lines) {
          if (line.startsWith('event:')) {
            eventType = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            eventDataRaw += line.slice(5).trim();
          }
        }

        if (!eventDataRaw) continue;

        try {
          const parsed = JSON.parse(eventDataRaw);
          if (eventType === 'sources') {
            onSources?.(parsed.sources || []);
          } else if (eventType === 'token' && parsed.text) {
            onToken?.(parsed.text);
          } else if (eventType === 'complete') {
            onComplete?.(parsed);
          } else if (eventType === 'error') {
            onError?.(parsed.message || 'Stream generation error');
          }
        } catch (e) {
          console.warn('Failed to parse SSE event payload:', e, eventDataRaw);
        }
      }
    }
  },

  deleteConversation: async (conversationId) => {
    const response = await api.delete(`/conversations/${conversationId}`);
    return response.data;
  },
};

// Study Notes API Services
export const studyNoteService = {
  createNote: async ({ title = null, content, conversation_id = null, resource_id = null, pinned = false, tags = null }) => {
    const payload = {
      content: content.trim(),
      pinned: Boolean(pinned),
    };
    if (title && title.trim()) payload.title = title.trim();
    if (conversation_id) payload.conversation_id = Number(conversation_id);
    if (resource_id) payload.resource_id = Number(resource_id);
    if (tags !== null) payload.tags = tags;

    const response = await api.post('/study-notes/', payload);
    return response.data;
  },

  getNotes: async (filters = {}) => {
    const params = {};
    if (filters.resource_id) params.resource_id = Number(filters.resource_id);
    if (filters.conversation_id) params.conversation_id = Number(filters.conversation_id);
    if (filters.pinned !== undefined && filters.pinned !== null) params.pinned = filters.pinned;

    const response = await api.get('/study-notes/', { params });
    return response.data;
  },

  getNote: async (noteId) => {
    const response = await api.get(`/study-notes/${noteId}`);
    return response.data;
  },

  updateNote: async (noteId, { title = null, content = null, pinned = null, tags = null }) => {
    const payload = {};
    if (title !== null) payload.title = title.trim();
    if (content !== null) payload.content = content.trim();
    if (pinned !== null) payload.pinned = Boolean(pinned);
    if (tags !== null) payload.tags = tags;

    const response = await api.patch(`/study-notes/${noteId}`, payload);
    return response.data;
  },

  deleteNote: async (noteId) => {
    const response = await api.delete(`/study-notes/${noteId}`);
    return response.data;
  },
};

// Bookmark API Services
export const bookmarkService = {
  addBookmark: async (resourceId) => {
    const response = await api.post('/bookmarks/', null, { params: { resource_id: Number(resourceId) } });
    return response.data;
  },

  removeBookmark: async (resourceId) => {
    const response = await api.delete(`/bookmarks/${resourceId}`);
    return response.data;
  },

  getBookmarks: async () => {
    const response = await api.get('/bookmarks/');
    return response.data;
  },

  getBookmarkedIds: async () => {
    const response = await api.get('/bookmarks/ids');
    return response.data;
  },

  getBookmarkStatus: async (resourceId) => {
    const response = await api.get(`/bookmarks/status/${resourceId}`);
    return response.data;
  },
};

// Collection API Services
export const collectionService = {
  createCollection: async ({ title, description = null }) => {
    const payload = { title: title.trim() };
    if (description && description.trim()) payload.description = description.trim();
    const response = await api.post('/collections/', payload);
    return response.data;
  },

  getCollections: async () => {
    const response = await api.get('/collections/');
    return response.data;
  },

  getCollection: async (collectionId) => {
    const response = await api.get(`/collections/${collectionId}`);
    return response.data;
  },

  updateCollection: async (collectionId, { title = null, description = null }) => {
    const payload = {};
    if (title !== null) payload.title = title.trim();
    if (description !== null) payload.description = description.trim();
    const response = await api.patch(`/collections/${collectionId}`, payload);
    return response.data;
  },

  deleteCollection: async (collectionId) => {
    const response = await api.delete(`/collections/${collectionId}`);
    return response.data;
  },

  addResourceToCollection: async (collectionId, resourceId) => {
    const payload = { resource_id: Number(resourceId) };
    const response = await api.post(`/collections/${collectionId}/items`, payload);
    return response.data;
  },

  removeResourceFromCollection: async (collectionId, resourceId) => {
    const response = await api.delete(`/collections/${collectionId}/items/${resourceId}`);
    return response.data;
  },

  getResourceMemberships: async (resourceId) => {
    const response = await api.get(`/collections/resource-memberships/${resourceId}`);
    return response.data;
  },
};

export default api;

// Study Prompt API Services
export const studyPromptService = {
  generate: async (resourceId) => {
    const response = await api.post(`/resources/${resourceId}/study-prompt`);
    return response.data;
  },
};
