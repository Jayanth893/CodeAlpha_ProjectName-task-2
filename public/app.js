/**
 * ==========================================================================
 * ECHO SPA CORE CONTROLLER (Vanilla JS Engine)
 * ==========================================================================
 */

class EchoApp {
  constructor() {
    this.currentUser = null;
    this.currentView = 'auth';
    this.targetProfileId = null;
    this.targetProfileUser = null;
    
    // Bind event handlers once DOM is loaded
    window.addEventListener('DOMContentLoaded', () => this.init());
  }

  async init() {
    console.log('[EchoApp] Initializing engine...');
    this.checkSession();
  }

  // Toast alert system
  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let indicatorSvg = '';
    if (type === 'error') {
      indicatorSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:20px;height:20px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
    } else if (type === 'success') {
      indicatorSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:20px;height:20px;"><polyline points="20 6 9 17 4 12"/></svg>`;
    } else {
      indicatorSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:20px;height:20px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
    }

    toast.innerHTML = `
      ${indicatorSvg}
      <span>${message}</span>
      <button class="toast-close" onclick="this.parentElement.remove()">&times;</button>
    `;

    container.appendChild(toast);
    
    // Auto remove after 4.5 seconds
    setTimeout(() => {
      if (toast.parentElement) {
        toast.style.animation = 'toastIn 0.3s reverse ease-in forwards';
        setTimeout(() => toast.remove(), 300);
      }
    }, 4500);
  }

  // Session verification on page load
  async checkSession() {
    try {
      const response = await fetch('/api/auth/me');
      const data = await response.json();
      
      if (response.ok && data.user) {
        this.currentUser = data.user;
        console.log('[EchoApp] Session found. Logged in as:', this.currentUser.username);
        this.setupUserUI();
        this.navigateTo('feed');
      } else {
        this.currentUser = null;
        this.navigateTo('auth');
      }
    } catch (error) {
      console.error('[EchoApp] Session check failed:', error);
      this.currentUser = null;
      this.navigateTo('auth');
    }
  }

  // Sets up user avatar, sidebar badges, etc.
  setupUserUI() {
    if (!this.currentUser) return;

    // Show main nav
    document.getElementById('main-nav').classList.remove('hidden');

    // Populate feed composer avatar
    const feedAvatar = document.getElementById('feed-composer-avatar');
    if (feedAvatar) {
      feedAvatar.innerHTML = this.createAvatarMarkup(this.currentUser);
    }

    // Populate sidebar widget
    const widget = document.getElementById('widget-profile');
    if (widget) {
      widget.innerHTML = `
        <div class="profile-snap-widget">
          <div class="profile-snap-avatar">
            ${this.createAvatarMarkup(this.currentUser)}
          </div>
          <h3 class="profile-snap-name" onclick="app.navigateToProfile('${this.currentUser.id}')">@${this.currentUser.username}</h3>
          <p class="profile-snap-bio">${this.escapeHTML(this.currentUser.bio) || "No bio added yet."}</p>
          <div class="profile-snap-stats">
            <div class="profile-snap-stat-item">
              <span class="p-num" id="widget-stat-posts">...</span>
              <span class="p-lbl">Echoes</span>
            </div>
            <div class="profile-snap-stat-item">
              <span class="p-num" id="widget-stat-followers">...</span>
              <span class="p-lbl">Followers</span>
            </div>
          </div>
        </div>
      `;
      this.loadWidgetStats();
    }
  }

  async loadWidgetStats() {
    try {
      const res = await fetch(`/api/users/${this.currentUser.id}`);
      const data = await res.json();
      if (res.ok) {
        const postsNum = document.getElementById('widget-stat-posts');
        const followersNum = document.getElementById('widget-stat-followers');
        if (postsNum) postsNum.textContent = data.posts.length;
        if (followersNum) followersNum.textContent = data.followerCount;
      }
    } catch (e) {
      console.error('Error fetching widget stats:', e);
    }
  }

  // Central View Swapping Navigator
  navigateTo(view) {
    this.currentView = view;
    console.log('[EchoApp] Navigating to view:', view);

    // Hide all views first
    document.getElementById('view-auth').classList.add('hidden');
    document.getElementById('view-feed').classList.add('hidden');
    document.getElementById('view-profile').classList.add('hidden');

    // Remove nav highlight classes
    document.getElementById('btn-feed').classList.remove('active');
    document.getElementById('btn-my-profile').classList.remove('active');

    if (view === 'auth') {
      document.getElementById('view-auth').classList.remove('hidden');
      document.getElementById('main-nav').classList.add('hidden');
    } else if (view === 'feed') {
      document.getElementById('view-feed').classList.remove('hidden');
      document.getElementById('btn-feed').classList.add('active');
      this.loadFeed();
      if (this.currentUser) {
        this.setupUserUI();
      }
    } else if (view === 'profile') {
      document.getElementById('view-profile').classList.remove('hidden');
      if (this.targetProfileId === this.currentUser?.id) {
        document.getElementById('btn-my-profile').classList.add('active');
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  navigateToMyProfile() {
    if (this.currentUser) {
      this.navigateToProfile(this.currentUser.id);
    } else {
      this.showToast('Please sign in to view your profile', 'error');
    }
  }

  async navigateToProfile(userId) {
    this.targetProfileId = userId;
    this.navigateTo('profile');

    const container = document.getElementById('profile-posts-container');
    container.innerHTML = `
      <div class="loading-state">
        <div class="spinner"></div>
        <span>Gathering profile details...</span>
      </div>
    `;

    try {
      const response = await fetch(`/api/users/${userId}`);
      const data = await response.json();

      if (!response.ok) {
        this.showToast(data.error || 'Failed to load profile', 'error');
        this.navigateTo('feed');
        return;
      }

      this.targetProfileUser = data.user;
      
      // Update UI components
      document.getElementById('profile-username').textContent = `@${data.user.username}`;
      document.getElementById('profile-email').textContent = data.user.email;
      document.getElementById('profile-bio').textContent = data.user.bio || "This user hasn't added a bio yet.";
      
      document.getElementById('profile-stat-posts').textContent = data.posts.length;
      document.getElementById('profile-stat-followers').textContent = data.followerCount;
      document.getElementById('profile-stat-following').textContent = data.followingCount;

      document.getElementById('profile-avatar-container').innerHTML = this.createAvatarMarkup(data.user);

      // Follow Button logic
      const followBtn = document.getElementById('btn-follow-toggle');
      if (this.currentUser && this.currentUser.id !== userId) {
        followBtn.classList.remove('hidden');
        if (data.isFollowing) {
          followBtn.className = 'btn-secondary';
          followBtn.innerHTML = '<span>Unfollow</span>';
        } else {
          followBtn.className = 'btn-primary';
          followBtn.innerHTML = '<span>Follow</span>';
        }
      } else {
        followBtn.classList.add('hidden'); // Hide follow button on own profile
      }

      // Render profile posts
      this.renderPosts(data.posts, container);

    } catch (error) {
      console.error('[EchoApp] Profile loading failed:', error);
      this.showToast('Error connecting to servers', 'error');
      this.navigateTo('feed');
    }
  }

  // Swapper for login / registration forms
  toggleAuthPanel(panel) {
    if (panel === 'register') {
      document.getElementById('panel-login').classList.add('hidden');
      document.getElementById('panel-register').classList.remove('hidden');
    } else {
      document.getElementById('panel-register').classList.add('hidden');
      document.getElementById('panel-login').classList.remove('hidden');
    }
  }

  // Toggle attached image URL composer field
  toggleImageInput() {
    const input = document.getElementById('post-image-url');
    input.classList.toggle('hidden');
    if (!input.classList.contains('hidden')) {
      input.focus();
    }
  }

  /* ==========================================================================
     AUTHENTICATION OPERATIONS
     ========================================================================== */
  async handleRegister(e) {
    e.preventDefault();
    const username = document.getElementById('reg-username').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;
    const bio = document.getElementById('reg-bio').value;
    const profilePictureUrl = document.getElementById('reg-avatar').value;

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password, bio, profilePictureUrl })
      });
      const data = await response.json();

      if (response.ok) {
        this.showToast('Welcome to Echo! Account created.', 'success');
        this.currentUser = data.user;
        document.getElementById('form-register').reset();
        this.setupUserUI();
        this.navigateTo('feed');
      } else {
        this.showToast(data.error || 'Registration failed', 'error');
      }
    } catch (error) {
      this.showToast('Failed to connect to the register endpoint', 'error');
    }
  }

  async handleLogin(e) {
    e.preventDefault();
    const emailOrUsername = document.getElementById('login-identifier').value;
    const password = document.getElementById('login-password').value;

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailOrUsername, password })
      });
      const data = await response.json();

      if (response.ok) {
        this.showToast('Access granted, welcome back!', 'success');
        this.currentUser = data.user;
        document.getElementById('form-login').reset();
        this.setupUserUI();
        this.navigateTo('feed');
      } else {
        this.showToast(data.error || 'Invalid credentials entered', 'error');
      }
    } catch (error) {
      this.showToast('Failed to connect to the login endpoint', 'error');
    }
  }

  async logout() {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (response.ok) {
        this.showToast('Logged out securely', 'success');
        this.currentUser = null;
        this.navigateTo('auth');
      } else {
        this.showToast('Logout failed on server', 'error');
      }
    } catch (error) {
      this.showToast('Connection error during logout', 'error');
    }
  }

  /* ==========================================================================
     POST OPERATIONS
     ========================================================================== */
  async loadFeed() {
    const container = document.getElementById('posts-container');
    container.innerHTML = `
      <div class="loading-state">
        <div class="spinner"></div>
        <span>Gathering echoes from the ether...</span>
      </div>
    `;

    try {
      const response = await fetch('/api/posts');
      const posts = await response.json();
      
      if (response.ok) {
        this.renderPosts(posts, container);
      } else {
        container.innerHTML = `<div class="empty-state">Failed to fetch recent echoes.</div>`;
      }
    } catch (error) {
      container.innerHTML = `<div class="empty-state">Error connecting to backend networks.</div>`;
    }
  }

  async createPost() {
    const textInput = document.getElementById('post-content');
    const imageInput = document.getElementById('post-image-url');
    const contentText = textInput.value;
    const imageUrl = imageInput.value;

    if (!contentText || contentText.trim() === '') {
      this.showToast('Your thoughts cannot be empty!', 'error');
      return;
    }

    try {
      const response = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contentText, imageUrl })
      });
      const data = await response.json();

      if (response.ok) {
        this.showToast('Echo published!', 'success');
        textInput.value = '';
        imageInput.value = '';
        imageInput.classList.add('hidden');
        
        // Dynamically prepend new post card to UI without a full reload
        const feedContainer = document.getElementById('posts-container');
        const emptyState = feedContainer.querySelector('.empty-state');
        if (emptyState) emptyState.remove();

        const postCard = this.createPostCardDOM(data.post);
        feedContainer.prepend(postCard);
        
        // Update local sidebar widget stats
        this.loadWidgetStats();
      } else {
        this.showToast(data.error || 'Failed to post', 'error');
      }
    } catch (error) {
      this.showToast('Network error while publishing post', 'error');
    }
  }

  // Post Card DOM Factory
  createPostCardDOM(post) {
    const card = document.createElement('div');
    card.className = 'post-card glass-card';
    card.id = `post-${post._id}`;

    const author = post.author || { username: 'deleted', profilePictureUrl: '' };
    const avatarRing = this.createAvatarMarkup(author);
    const contentEscaped = this.escapeHTML(post.contentText);
    const imageMarkup = post.imageUrl ? `
      <div class="post-image-container">
        <img src="${post.imageUrl}" alt="Post attachment">
      </div>
    ` : '';
    
    // Check if liked by logged in user
    const hasLiked = this.currentUser && post.likes && post.likes.includes(this.currentUser.id);
    const likeBtnClass = hasLiked ? 'action-btn action-btn-like liked' : 'action-btn action-btn-like';
    const likeCount = post.likes ? post.likes.length : 0;
    const commentsCount = post.commentsCount || 0;
    const elapsed = this.formatTimeElapsed(post.createdAt);

    card.innerHTML = `
      <div class="post-card-header">
        <div class="post-author-info" onclick="app.navigateToProfile('${author._id || author.id}')">
          <div class="avatar-container">
            ${avatarRing}
          </div>
          <div>
            <span class="post-author-name">@${author.username}</span>
            <div class="post-meta-time">${elapsed}</div>
          </div>
        </div>
      </div>
      <div class="post-card-content">
        <p class="post-text">${contentEscaped}</p>
        ${imageMarkup}
      </div>
      <div class="post-actions-strip">
        <button class="${likeBtnClass}" id="btn-like-${post._id}" onclick="app.toggleLike('${post._id}')">
          <svg class="action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
          </svg>
          <span class="like-count">${likeCount}</span>
        </button>
        <button class="action-btn action-btn-comment" onclick="app.toggleComments('${post._id}')">
          <svg class="action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
          <span class="comment-count-text">${commentsCount} comments</span>
        </button>
      </div>
      <!-- Hidden comments drawer injected here -->
      <div id="drawer-${post._id}" class="comments-drawer hidden">
        <div class="comments-list" id="list-${post._id}"></div>
        <div class="comment-composer">
          <input type="text" id="input-${post._id}" placeholder="Write a comment... (Max 280 characters)" maxlength="280">
          <button class="btn-primary btn-comment-submit" onclick="app.submitComment('${post._id}')">Send</button>
        </div>
      </div>
    `;
    return card;
  }

  renderPosts(posts, container) {
    container.innerHTML = '';
    if (posts.length === 0) {
      container.innerHTML = `<div class="empty-state">No echoes in this chamber yet...</div>`;
      return;
    }
    posts.forEach(post => {
      const card = this.createPostCardDOM(post);
      container.appendChild(card);
    });
  }

  /* ==========================================================================
     LIKE AND FOLLOW INTERACTIONS
     ========================================================================== */
  async toggleLike(postId) {
    if (!this.currentUser) {
      this.showToast('Please login to like posts', 'error');
      return;
    }

    const likeBtn = document.getElementById(`btn-like-${postId}`);
    const countSpan = likeBtn.querySelector('.like-count');

    try {
      const response = await fetch(`/api/posts/${postId}/like`, { method: 'POST' });
      const data = await response.json();

      if (response.ok) {
        countSpan.textContent = data.likeCount;
        if (data.liked) {
          likeBtn.classList.add('liked');
        } else {
          likeBtn.classList.remove('liked');
        }
      } else {
        this.showToast(data.error || 'Failed to toggle like', 'error');
      }
    } catch (error) {
      this.showToast('Network error during like action', 'error');
    }
  }

  async toggleFollow() {
    if (!this.currentUser) {
      this.showToast('Please login to follow users', 'error');
      return;
    }

    const followBtn = document.getElementById('btn-follow-toggle');
    const targetId = this.targetProfileId;

    try {
      const response = await fetch(`/api/users/${targetId}/follow`, { method: 'POST' });
      const data = await response.json();

      if (response.ok) {
        this.showToast(data.message, 'success');
        
        // Update stats counters
        document.getElementById('profile-stat-followers').textContent = data.followerCount;
        
        // Swap button styles
        if (data.following) {
          followBtn.className = 'btn-secondary';
          followBtn.innerHTML = '<span>Unfollow</span>';
        } else {
          followBtn.className = 'btn-primary';
          followBtn.innerHTML = '<span>Follow</span>';
        }

        // Update local widget snaps
        this.loadWidgetStats();
      } else {
        this.showToast(data.error || 'Failed to perform follow action', 'error');
      }
    } catch (error) {
      this.showToast('Network connection failure', 'error');
    }
  }

  /* ==========================================================================
     COMMENTS DRAWER OPERATIONS
     ========================================================================== */
  async toggleComments(postId) {
    const drawer = document.getElementById(`drawer-${postId}`);
    const list = document.getElementById(`list-${postId}`);
    
    drawer.classList.toggle('hidden');
    if (drawer.classList.contains('hidden')) return;

    list.innerHTML = `<div class="spinner" style="width:20px;height:20px;margin:20px auto;"></div>`;

    try {
      const response = await fetch(`/api/posts/${postId}/comments`);
      const comments = await response.json();

      if (response.ok) {
        list.innerHTML = '';
        if (comments.length === 0) {
          list.innerHTML = `<div class="empty-state" style="padding:16px;font-size:12px;">No comments yet. Be the first!</div>`;
          return;
        }

        comments.forEach(comment => {
          const item = document.createElement('div');
          item.className = 'comment-item';
          
          const cAuthor = comment.author || { username: 'deleted', profilePictureUrl: '' };
          const elapsed = this.formatTimeElapsed(comment.createdAt);

          item.innerHTML = `
            <div class="avatar-circle-sm gradient-avatar-${(cAuthor.username.charCodeAt(0) % 5) + 1}">
              ${cAuthor.username.substring(0, 1).toUpperCase()}
            </div>
            <div class="comment-item-body">
              <div class="comment-item-header">
                <span class="comment-author-badge" onclick="app.navigateToProfile('${cAuthor._id || cAuthor.id}')">@${cAuthor.username}</span>
                <span class="comment-time">${elapsed}</span>
              </div>
              <p class="comment-text">${this.escapeHTML(comment.contentText)}</p>
            </div>
          `;
          list.appendChild(item);
        });
      } else {
        list.innerHTML = `<div class="empty-state" style="padding:16px;">Failed to gather comments.</div>`;
      }
    } catch (error) {
      list.innerHTML = `<div class="empty-state" style="padding:16px;">Network error loading comments.</div>`;
    }
  }

  async submitComment(postId) {
    if (!this.currentUser) {
      this.showToast('Please login to comment', 'error');
      return;
    }

    const input = document.getElementById(`input-${postId}`);
    const contentText = input.value;

    if (!contentText || contentText.trim() === '') {
      this.showToast('Comments cannot be empty!', 'error');
      return;
    }

    try {
      const response = await fetch(`/api/posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contentText })
      });
      const data = await response.json();

      if (response.ok) {
        input.value = '';
        this.showToast('Comment posted successfully', 'success');
        
        // Dynamically append the comment to comments list
        const list = document.getElementById(`list-${postId}`);
        const emptyState = list.querySelector('.empty-state');
        if (emptyState) emptyState.remove();

        const item = document.createElement('div');
        item.className = 'comment-item';
        
        const cAuthor = data.comment.author || this.currentUser;
        const elapsed = this.formatTimeElapsed(data.comment.createdAt);

        item.innerHTML = `
          <div class="avatar-circle-sm gradient-avatar-${(cAuthor.username.charCodeAt(0) % 5) + 1}">
            ${cAuthor.username.substring(0, 1).toUpperCase()}
          </div>
          <div class="comment-item-body">
            <div class="comment-item-header">
              <span class="comment-author-badge" onclick="app.navigateToProfile('${cAuthor.id || cAuthor._id}')">@${cAuthor.username}</span>
              <span class="comment-time">${elapsed}</span>
            </div>
            <p class="comment-text">${this.escapeHTML(data.comment.contentText)}</p>
          </div>
        `;
        list.appendChild(item);
        list.scrollTop = list.scrollHeight;

        // Increment count indicator on post card
        const postCard = document.getElementById(`post-${postId}`);
        const countBtn = postCard.querySelector('.comment-count-text');
        if (countBtn) {
          const currentCount = parseInt(countBtn.textContent) || 0;
          countBtn.textContent = `${currentCount + 1} comments`;
        }
      } else {
        this.showToast(data.error || 'Failed to submit comment', 'error');
      }
    } catch (error) {
      this.showToast('Connection error commenting', 'error');
    }
  }

  /* ==========================================================================
     UTILITY HELPERS
     ========================================================================== */
  createAvatarMarkup(user) {
    if (user && user.profilePictureUrl && user.profilePictureUrl.trim() !== '') {
      return `<div class="avatar-circle" style="background-image: url('${user.profilePictureUrl}')"></div>`;
    }
    const fallbackLetter = user && user.username ? user.username.substring(0, 1).toUpperCase() : 'E';
    // Modulo math to pick preset color grids based on alphabet index
    const index = user && user.username ? (user.username.charCodeAt(0) % 5) + 1 : 1;
    return `<div class="avatar-circle gradient-avatar-${index}">${fallbackLetter}</div>`;
  }

  escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
      tag => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
      }[tag] || tag)
    );
  }

  formatTimeElapsed(timestamp) {
    const postDate = new Date(timestamp);
    const now = new Date();
    const diffMs = now - postDate;
    
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffSecs < 60) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    return postDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }
}

// Global App Instance
const app = new EchoApp();
