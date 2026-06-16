// Global State
let allNotes = [];
let filteredNotes = [];
let selectedNote = null;
let activeCategory = 'all';
let searchQuery = '';

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const retryBtn = document.getElementById('retry-btn');
const resetFiltersBtn = document.getElementById('reset-filters-btn');
const clearSearchBtn = document.getElementById('clear-search-btn');
const searchInput = document.getElementById('search-input');
const categoryFilters = document.getElementById('category-filters');
const lastUpdatedSpan = document.getElementById('last-updated');

const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const emptyState = document.getElementById('empty-state');
const notesList = document.getElementById('notes-list');

const tweetEmptyState = document.getElementById('tweet-empty-state');
const tweetActiveState = document.getElementById('tweet-active-state');
const deselectBtn = document.getElementById('deselect-btn');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const tweetLinkPreview = document.getElementById('tweet-link-preview');
const xPostText = document.getElementById('x-post-text');
const copyTweetBtn = document.getElementById('copy-tweet-btn');
const submitTweetBtn = document.getElementById('submit-tweet-btn');
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toast-message');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    fetchNotes();
    setupEventListeners();
});

// Event Listeners Setup
function setupEventListeners() {
    refreshBtn.addEventListener('click', fetchNotes);
    retryBtn.addEventListener('click', fetchNotes);
    
    // Search filter
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        clearSearchBtn.style.display = searchQuery.length > 0 ? 'block' : 'none';
        applyFilters();
    });
    
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        applyFilters();
        searchInput.focus();
    });
    
    resetFiltersBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        
        // Reset category buttons
        document.querySelectorAll('.filter-tag').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.category === 'all') btn.classList.add('active');
        });
        activeCategory = 'all';
        applyFilters();
    });
    
    // Category chips filter
    categoryFilters.addEventListener('click', (e) => {
        const button = e.target.closest('.filter-tag');
        if (!button) return;
        
        document.querySelectorAll('.filter-tag').forEach(btn => btn.classList.remove('active'));
        button.classList.add('active');
        
        activeCategory = button.dataset.category;
        applyFilters();
    });
    
    // Tweet builder actions
    deselectBtn.addEventListener('click', deselectNote);
    
    tweetTextarea.addEventListener('input', () => {
        updateTweetPreview();
    });
    
    copyTweetBtn.addEventListener('click', () => {
        const text = tweetTextarea.value;
        const url = selectedNote ? selectedNote.link : '';
        const combined = `${text}\n\n${url}`.trim();
        
        navigator.clipboard.writeText(combined).then(() => {
            showToast("Copied tweet to clipboard!");
        }).catch(err => {
            console.error('Failed to copy: ', err);
            showToast("Failed to copy text", true);
        });
    });
    
    submitTweetBtn.addEventListener('click', () => {
        if (!selectedNote) return;
        const text = encodeURIComponent(tweetTextarea.value);
        const url = encodeURIComponent(selectedNote.link);
        const twitterUrl = `https://twitter.com/intent/tweet?text=${text}&url=${url}`;
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
    });
}

// Fetch Notes from Flask API
async function fetchNotes() {
    refreshBtn.classList.add('refreshing');
    refreshBtn.disabled = true;
    
    showState('loading');
    
    try {
        const response = await fetch('/api/notes');
        const result = await response.json();
        
        if (result.success) {
            allNotes = result.data;
            applyFilters();
            
            // Update timestamp
            const now = new Date();
            const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            lastUpdatedSpan.textContent = `Last checked: ${timeStr}`;
        } else {
            showError(result.error || "Failed to parse release notes");
        }
    } catch (err) {
        showError("Unable to connect to the Flask server. Please ensure the server is running.");
        console.error(err);
    } finally {
        refreshBtn.classList.remove('refreshing');
        refreshBtn.disabled = false;
    }
}

// Apply Search and Category Filters
function applyFilters() {
    filteredNotes = allNotes.filter(note => {
        // Category Filter
        const matchesCategory = activeCategory === 'all' || note.type.toLowerCase() === activeCategory;
        
        // Search Filter (checks title/date, type, and content text)
        const matchesSearch = searchQuery === '' || 
            note.date.toLowerCase().includes(searchQuery) ||
            note.type.toLowerCase().includes(searchQuery) ||
            note.content_text.toLowerCase().includes(searchQuery);
            
        return matchesCategory && matchesSearch;
    });
    
    renderNotesList();
}

// Render the notes list in UI
function renderNotesList() {
    notesList.innerHTML = '';
    
    if (filteredNotes.length === 0) {
        showState('empty');
        return;
    }
    
    showState('list');
    
    filteredNotes.forEach(note => {
        const isSelected = selectedNote && selectedNote.id === note.id;
        
        const card = document.createElement('div');
        card.className = `note-card ${isSelected ? 'selected' : ''}`;
        card.dataset.id = note.id;
        card.dataset.typeLower = note.type.toLowerCase();
        
        card.innerHTML = `
            <div class="card-header">
                <div class="card-meta">
                    <span class="card-select-trigger" title="Select this update">
                        <i class="fa-solid fa-check"></i>
                    </span>
                    <span class="card-date">
                        <i class="fa-regular fa-calendar"></i> ${note.date}
                    </span>
                </div>
                <span class="badge">${note.type}</span>
            </div>
            <div class="card-content">
                ${note.content_html}
            </div>
            <div class="card-actions">
                <button class="btn-card-action btn-tweet-trigger" title="Tweet this specific update">
                    <i class="fa-brands fa-x-twitter"></i> Tweet This
                </button>
            </div>
        `;
        
        // Click on card selects it
        card.addEventListener('click', (e) => {
            // If user clicked a link in the card content, do not intercept it
            if (e.target.tagName === 'A') return;
            
            // If they clicked the Tweet This button, handle and load
            selectNote(note);
        });
        
        notesList.appendChild(card);
    });
}

// Select a Note and load into Composer
function selectNote(note) {
    selectedNote = note;
    
    // Highlight active card
    document.querySelectorAll('.note-card').forEach(card => {
        if (card.dataset.id === note.id) {
            card.classList.add('selected');
        } else {
            card.classList.remove('selected');
        }
    });
    
    // Switch composer view
    tweetEmptyState.style.display = 'none';
    tweetActiveState.style.display = 'flex';
    
    // Generate initial tweet content
    const tweetText = generateDefaultTweetText(note);
    tweetTextarea.value = tweetText;
    
    // Update link preview
    tweetLinkPreview.href = note.link;
    tweetLinkPreview.textContent = truncateLink(note.link);
    
    updateTweetPreview();
    tweetTextarea.focus();
}

// Deselect note
function deselectNote() {
    selectedNote = null;
    document.querySelectorAll('.note-card').forEach(card => card.classList.remove('selected'));
    
    tweetActiveState.style.display = 'none';
    tweetEmptyState.style.display = 'flex';
}

// Generate the initial text draft for a note
function generateDefaultTweetText(note) {
    const typeLabel = note.type.toLowerCase() === 'update' ? 'Update' : note.type;
    const prefix = `BigQuery ${typeLabel} (${note.date}): `;
    
    // Clean up content text (remove double spaces, format nicely)
    let text = note.content_text.replace(/\s+/g, ' ').trim();
    
    // Twitter URL counts as 23 characters
    const maxTextLen = 280 - 23 - prefix.length - 5;
    
    if (text.length > maxTextLen) {
        text = text.substring(0, maxTextLen - 3) + '...';
    }
    
    return `${prefix}${text}`;
}

// Update character counts and the live visual mock tweet
function updateTweetPreview() {
    const text = tweetTextarea.value;
    const textLength = text.length;
    
    // Twitter link counts as 23 characters
    const urlLength = 23;
    const totalLength = textLength > 0 ? (textLength + 1 + urlLength) : urlLength;
    
    charCounter.textContent = totalLength;
    
    // Character count warning states
    const countContainer = charCounter.parentElement;
    if (totalLength > 280) {
        countContainer.className = 'char-count-container error';
        submitTweetBtn.disabled = true;
        submitTweetBtn.title = "Tweet exceeds the 280 character limit";
    } else if (totalLength > 260) {
        countContainer.className = 'char-count-container warning';
        submitTweetBtn.disabled = false;
        submitTweetBtn.removeAttribute('title');
    } else {
        countContainer.className = 'char-count-container';
        submitTweetBtn.disabled = false;
        submitTweetBtn.removeAttribute('title');
    }
    
    // Prettify live tweet text preview in the X post mockup
    // Parse links/mentions and turn them blue in mockup
    let htmlText = escapeHTML(text);
    
    // Highlight links/code snippets in the mockup
    htmlText = htmlText.replace(/(https?:\/\/[^\s]+)/g, '<span style="color: var(--gcp-blue)">$1</span>');
    htmlText = htmlText.replace(/`([^`]+)`/g, '<code style="background: rgba(255,255,255,0.1); padding: 1px 4px; border-radius: 3px; font-family: monospace;">$1</code>');
    
    xPostText.innerHTML = htmlText;
}

// Helpers
function showState(state) {
    loadingState.style.display = state === 'loading' ? 'flex' : 'none';
    errorState.style.display = state === 'error' ? 'flex' : 'none';
    emptyState.style.display = state === 'empty' ? 'flex' : 'none';
    notesList.style.display = state === 'list' ? 'flex' : 'none';
}

function showError(msg) {
    errorMessage.textContent = msg;
    showState('error');
}

function showToast(message, isError = false) {
    toastMessage.textContent = message;
    toast.style.background = isError ? 'var(--gcp-red)' : '#10b981';
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function truncateLink(url) {
    if (url.length <= 35) return url;
    return url.substring(0, 22) + '...' + url.substring(url.length - 10);
}

function escapeHTML(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
