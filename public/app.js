/**
 * ==========================================================================
 * ECHO SPA CORE CONTROLLER (Vanilla JS Engine with Premium Upgrades)
 * ==========================================================================
 */

class EchoApp {
  constructor() {
    this.currentUser = null;
    this.currentView = 'auth';
    this.targetProfileId = null;
    this.targetProfileUser = null;
    
    // Feature additions states
    this.allPosts = [];
    this.explorePosts = [];
    this.activeChatUserId = null;
    this.postImageFile = null;
    this.settingsAvatarFile = null;
    
    // Pollers
    this.notificationPollInterval = null;
    this.chatPollInterval = null;

    // Bind event handlers once DOM is loaded
    window.addEventListener('DOMContentLoaded', () => this.init());
  }

  async init() {
    console.log('[EchoApp] Initializing engine with expand features...');
    this.checkSession();
    this.startGlobalPolling();
  }

  // Polling systems for real-time feel
  startGlobalPolling() {
    // Poll notifications count every 12 seconds
    this.notificationPollInterval = setInterval(() => this.pollUnreadNotificationsCount(), 12000);
    // Poll active chat log every 4 seconds
    this.chatPollInterval = setInterval(() => this.pollActiveChatLog(), 4000);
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
        this.pollUnreadNotificationsCount();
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
          <h3 class="profile-snap-name" onclick="app.navigateToProfile('${this.currentUser.id || this.currentUser._id}')">@${this.currentUser.username}</h3>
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
      const res = await fetch(`/api/users/${this.currentUser.id || this.currentUser._id}`);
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
    document.getElementById('view-explore').classList.add('hidden');
    document.getElementById('view-notifications').classList.add('hidden');
    document.getElementById('view-messages').classList.add('hidden');
    document.getElementById('view-settings').classList.add('hidden');

    // Remove active highlight class from all nav buttons
    const navButtons = document.querySelectorAll('.nav-btn');
    navButtons.forEach(btn => btn.classList.remove('active'));

    if (view === 'auth') {
      document.getElementById('view-auth').classList.remove('hidden');
      document.getElementById('main-nav').classList.add('hidden');
    } else {
      document.getElementById('main-nav').classList.remove('hidden');
      
      const activeBtn = document.getElementById(`btn-${view === 'profile' ? 'my-profile' : view}`);
      if (activeBtn) activeBtn.classList.add('active');

      if (view === 'feed') {
        document.getElementById('view-feed').classList.remove('hidden');
        this.loadFeed();
        if (this.currentUser) {
          this.setupUserUI();
        }
      } else if (view === 'explore') {
        document.getElementById('view-explore').classList.remove('hidden');
        this.loadExplore();
      } else if (view === 'notifications') {
        document.getElementById('view-notifications').classList.remove('hidden');
        this.loadNotifications();
      } else if (view === 'messages') {
        document.getElementById('view-messages').classList.remove('hidden');
        this.loadChatContacts();
      } else if (view === 'settings') {
        document.getElementById('view-settings').classList.remove('hidden');
        this.loadSettingsFields();
      } else if (view === 'profile') {
        document.getElementById('view-profile').classList.remove('hidden');
        if (this.targetProfileId === this.currentUser?.id || this.targetProfileId === this.currentUser?._id) {
          document.getElementById('btn-my-profile').classList.add('active');
        }
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  navigateToMyProfile() {
    if (this.currentUser) {
      this.navigateToProfile(this.currentUser.id || this.currentUser._id);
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
      const curId = this.currentUser?.id || this.currentUser?._id;
      if (this.currentUser && curId !== userId) {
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

  /* ==========================================================================
     IMAGE SELECT & FILE PREVIEWS
     ========================================================================== */
  handlePostImageSelect(e) {
    const file = e.target.files[0];
    if (file) {
      this.postImageFile = file;
      document.getElementById('attach-text').textContent = "Change Image";
      
      // Load file preview
      const reader = new FileReader();
      reader.onload = (event) => {
        const previewImg = document.getElementById('post-image-preview');
        previewImg.src = event.target.result;
        document.getElementById('post-image-preview-wrapper').classList.remove('hidden');
      };
      reader.readAsDataURL(file);
    }
  }

  clearPostImagePreview(e) {
    if (e) e.stopPropagation();
    this.postImageFile = null;
    document.getElementById('post-image-file').value = '';
    document.getElementById('attach-text').textContent = "Attach Image";
    document.getElementById('post-image-preview-wrapper').classList.add('hidden');
    document.getElementById('post-image-preview').src = '';
  }

  handleRegisterAvatarSelect(e) {
    const file = e.target.files[0];
    const nameLabel = document.getElementById('reg-avatar-file-name');
    if (file) {
      nameLabel.textContent = file.name;
    } else {
      nameLabel.textContent = "No file chosen";
    }
  }

  handleSettingsAvatarSelect(e) {
    const file = e.target.files[0];
    const nameLabel = document.getElementById('settings-avatar-file-name');
    const previewImg = document.getElementById('settings-avatar-preview');
    const container = document.getElementById('settings-avatar-preview-container');
    
    if (file) {
      this.settingsAvatarFile = file;
      nameLabel.textContent = file.name;

      const reader = new FileReader();
      reader.onload = (event) => {
        previewImg.src = event.target.result;
        container.classList.remove('hidden');
      };
      reader.readAsDataURL(file);
    } else {
      this.settingsAvatarFile = null;
      nameLabel.textContent = "No file chosen";
      container.classList.add('hidden');
      previewImg.src = '';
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
    const fileInput = document.getElementById('reg-avatar-file');

    // Setup form payload
    const registerData = { username, email, password, bio };

    // Register accepts raw URL payload. For files, we register first and upload in Settings, or upload via base64.
    // To keep it simple, we convert the register avatar file to a base64 string or send URL.
    if (fileInput && fileInput.files[0]) {
      const file = fileInput.files[0];
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = async () => {
        registerData.profilePictureUrl = reader.result; // Send base64 dataURI
        await this.submitRegisterRequest(registerData);
      };
      reader.onerror = () => {
        this.showToast('Failed to process avatar file. Continuing without avatar.', 'error');
        this.submitRegisterRequest(registerData);
      };
    } else {
      await this.submitRegisterRequest(registerData);
    }
  }

  async submitRegisterRequest(payload) {
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await response.json();

      if (response.ok) {
        this.showToast('Welcome to Echo! Account created.', 'success');
        this.currentUser = data.user;
        document.getElementById('form-register').reset();
        document.getElementById('reg-avatar-file-name').textContent = "No file chosen";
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
        this.pollUnreadNotificationsCount();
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
        
        // Clear counts and badges
        const badge = document.getElementById('notifications-badge');
        if (badge) badge.classList.add('hidden');

        this.navigateTo('auth');
      } else {
        this.showToast('Logout failed on server', 'error');
      }
    } catch (error) {
      this.showToast('Connection error during logout', 'error');
    }
  }

  /* ==========================================================================
     FEED AND POST OPERATIONS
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
        this.allPosts = posts; // Cache posts locally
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
    const contentText = textInput.value;

    if (!contentText || contentText.trim() === '') {
      this.showToast('Your thoughts cannot be empty!', 'error');
      return;
    }

    // Use FormData for binary file uploads
    const formData = new FormData();
    formData.append('contentText', contentText);
    if (this.postImageFile) {
      formData.append('postImage', this.postImageFile);
    }

    try {
      const response = await fetch('/api/posts', {
        method: 'POST',
        body: formData // Sends multipart/form-data
      });
      const data = await response.json();

      if (response.ok) {
        this.showToast('Echo published!', 'success');
        textInput.value = '';
        this.clearPostImagePreview();
        
        // Prepend post to local cache and reload feed view
        this.allPosts.unshift(data.post);
        
        const feedContainer = document.getElementById('posts-container');
        const emptyState = feedContainer.querySelector('.empty-state');
        if (emptyState) emptyState.remove();

        const postCard = this.createPostCardDOM(data.post);
        feedContainer.prepend(postCard);
        
        // Update widget stats
        this.loadWidgetStats();
      } else {
        this.showToast(data.error || 'Failed to post', 'error');
      }
    } catch (error) {
      this.showToast('Network error while publishing post', 'error');
    }
  }

  renderPosts(posts, container) {
    container.innerHTML = '';
    if (posts.length === 0) {
      container.innerHTML = `<div class="empty-state">No echoes match this keyword...</div>`;
      return;
    }
    posts.forEach(post => {
      const card = this.createPostCardDOM(post);
      container.appendChild(card);
    });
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
    const hasLiked = this.currentUser && post.likes && (post.likes.includes(this.currentUser.id) || post.likes.includes(this.currentUser._id));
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
     EXPLORE & DYNAMIC HASHTAGS
     ========================================================================== */
  async loadExplore() {
    const container = document.getElementById('explore-posts-container');
    container.innerHTML = `
      <div class="loading-state">
        <div class="spinner"></div>
        <span>Opening exploration channels...</span>
      </div>
    `;

    try {
      const response = await fetch('/api/posts');
      const posts = await response.json();
      
      if (response.ok) {
        this.explorePosts = posts;
        this.renderPosts(posts, container);
        this.aggregateAndRenderHashtags(posts);
      } else {
        container.innerHTML = `<div class="empty-state">Failed to load explore feed.</div>`;
      }
    } catch (e) {
      container.innerHTML = `<div class="empty-state">Error connecting to explore network.</div>`;
    }
  }

  aggregateAndRenderHashtags(posts) {
    const counts = {};
    posts.forEach(post => {
      if (!post.contentText) return;
      // Find all hashtags
      const matches = post.contentText.match(/#\w+/g);
      if (matches) {
        matches.forEach(tag => {
          const lower = tag.toLowerCase();
          counts[lower] = (counts[lower] || 0) + 1;
        });
      }
    });

    // Sort tags
    const sortedTags = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    const tagsContainer = document.getElementById('explore-trending-tags');
    tagsContainer.innerHTML = '';

    if (sortedTags.length === 0) {
      tagsContainer.innerHTML = `<p class="no-tags-text">No trending hashtags echoing right now.</p>`;
      return;
    }

    sortedTags.forEach(tag => {
      const item = document.createElement('div');
      item.className = 'trending-tag-item';
      item.onclick = () => {
        document.getElementById('explore-search-input').value = tag;
        this.handleExploreSearch();
      };
      item.innerHTML = `
        <span class="tag-name">${tag}</span>
        <span class="tag-count">${counts[tag]} echoes</span>
      `;
      tagsContainer.appendChild(item);
    });
  }

  handleExploreSearch() {
    const query = document.getElementById('explore-search-input').value.trim().toLowerCase();
    const container = document.getElementById('explore-posts-container');
    const clearBtn = document.getElementById('btn-clear-explore-search');
    
    if (query === '') {
      clearBtn.classList.add('hidden');
      this.renderPosts(this.explorePosts, container);
      document.getElementById('explore-feed-title').textContent = "Explore Echo Chamber";
      return;
    }

    clearBtn.classList.remove('hidden');
    document.getElementById('explore-feed-title').textContent = `Results for "${query}"`;

    const filtered = this.explorePosts.filter(post => {
      const contentMatch = post.contentText && post.contentText.toLowerCase().includes(query);
      const userMatch = post.author && post.author.username && post.author.username.toLowerCase().includes(query);
      return contentMatch || userMatch;
    });

    this.renderPosts(filtered, container);
  }

  clearExploreSearch() {
    document.getElementById('explore-search-input').value = '';
    this.handleExploreSearch();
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
     NOTIFICATIONS LOGIC
     ========================================================================== */
  async loadNotifications() {
    const container = document.getElementById('notifications-list-container');
    container.innerHTML = `<div class="spinner" style="margin:40px auto;"></div>`;

    try {
      const response = await fetch('/api/notifications');
      const data = await response.json();
      
      if (response.ok) {
        container.innerHTML = '';
        if (data.length === 0) {
          container.innerHTML = `<div class="empty-state">No notification activities yet.</div>`;
          return;
        }

        data.forEach(notif => {
          const card = document.createElement('div');
          card.className = `notification-card ${notif.isRead ? 'read' : 'unread'}`;
          
          let actionText = '';
          if (notif.type === 'like') {
            actionText = 'liked your echo';
          } else if (notif.type === 'comment') {
            actionText = 'commented on your echo';
          } else if (notif.type === 'follow') {
            actionText = 'started following you';
          }

          const elapsed = this.formatTimeElapsed(notif.createdAt);
          const sender = notif.sender || { username: 'deleted', profilePictureUrl: '' };

          card.innerHTML = `
            <div class="notification-avatar" onclick="app.navigateToProfile('${sender._id || sender.id}')">
              ${this.createAvatarMarkup(sender)}
            </div>
            <div class="notification-body">
              <p>
                <strong class="clickable" onclick="app.navigateToProfile('${sender._id || sender.id}')">@${sender.username}</strong> 
                <span>${actionText}</span>
              </p>
              ${notif.post ? `<div class="notification-post-quote">"${this.escapeHTML(notif.post.contentText.substring(0, 60))}"</div>` : ''}
              <span class="notification-time">${elapsed}</span>
            </div>
          `;
          container.appendChild(card);
        });

        // Mark all as read when opening notifications
        this.markAllNotificationsRead(false);
      } else {
        container.innerHTML = `<div class="empty-state">Failed to retrieve notifications.</div>`;
      }
    } catch (e) {
      container.innerHTML = `<div class="empty-state">Error connecting to notification service.</div>`;
    }
  }

  async pollUnreadNotificationsCount() {
    if (!this.currentUser) return;
    try {
      const response = await fetch('/api/notifications');
      const data = await response.json();
      if (response.ok) {
        const unreadCount = data.filter(n => !n.isRead).length;
        const badge = document.getElementById('notifications-badge');
        if (badge) {
          if (unreadCount > 0) {
            badge.textContent = unreadCount;
            badge.classList.remove('hidden');
          } else {
            badge.classList.add('hidden');
          }
        }
      }
    } catch (e) {
      // Quietly ignore network failures during polling
    }
  }

  async markAllNotificationsRead(showToast = true) {
    try {
      const response = await fetch('/api/notifications/read', { method: 'POST' });
      if (response.ok) {
        if (showToast) this.showToast('All notifications marked as read', 'success');
        const badge = document.getElementById('notifications-badge');
        if (badge) badge.classList.add('hidden');
        
        // Update local classes
        const unreadCards = document.querySelectorAll('.notification-card.unread');
        unreadCards.forEach(c => {
          c.classList.remove('unread');
          c.classList.add('read');
        });
      }
    } catch (e) {
      console.error(e);
    }
  }

  /* ==========================================================================
     DIRECT MESSAGING LOGIC
     ========================================================================== */
  async loadChatContacts() {
    const container = document.getElementById('contacts-container');
    container.innerHTML = `<div class="spinner" style="margin:20px auto;width:20px;height:20px;"></div>`;

    try {
      const response = await fetch('/api/messages/users');
      const data = await response.json();
      
      if (response.ok) {
        container.innerHTML = '';
        if (data.length === 0) {
          container.innerHTML = `<div class="empty-state" style="padding:10px;font-size:12px;">No active chat users.</div>`;
          return;
        }

        data.forEach(contact => {
          const item = document.createElement('div');
          const isSelected = this.activeChatUserId === contact._id;
          item.className = `contact-item ${isSelected ? 'selected' : ''}`;
          item.id = `contact-${contact._id}`;
          item.onclick = () => this.selectChatContact(contact._id, contact.username, contact);

          const preview = contact.lastMessage ? 
            `${contact.lastMessage.isSentByMe ? 'You: ' : ''}${this.escapeHTML(contact.lastMessage.contentText.substring(0, 20))}` : 
            'Start a conversation';

          item.innerHTML = `
            <div class="contact-avatar">
              ${this.createAvatarMarkup(contact)}
            </div>
            <div class="contact-info">
              <span class="contact-name">@${contact.username}</span>
              <span class="contact-preview" id="contact-prev-${contact._id}">${preview}</span>
            </div>
          `;
          container.appendChild(item);
        });
      }
    } catch (e) {
      container.innerHTML = `<div class="empty-state">Error listing contacts.</div>`;
    }
  }

  selectChatContact(userId, username, contactData) {
    this.activeChatUserId = userId;

    // Remove selected state from other contacts
    const contacts = document.querySelectorAll('.contact-item');
    contacts.forEach(c => c.classList.remove('selected'));
    
    // Add selected state
    const current = document.getElementById(`contact-${userId}`);
    if (current) current.classList.add('selected');

    // Populate active chat window headers
    document.getElementById('chat-no-selection').classList.add('hidden');
    document.getElementById('chat-active-window').classList.remove('hidden');
    
    document.getElementById('chat-header-name').textContent = `@${username}`;
    document.getElementById('chat-header-avatar').innerHTML = this.createAvatarMarkup(contactData);
    
    // Fetch messages log
    this.loadConversation(userId, true);
  }

  async loadConversation(userId, shouldScroll = true) {
    const container = document.getElementById('chat-messages-log-container');
    if (shouldScroll) {
      container.innerHTML = `<div class="spinner" style="margin:40px auto;width:24px;height:24px;"></div>`;
    }

    try {
      const response = await fetch(`/api/messages/${userId}`);
      const messages = await response.json();
      
      if (response.ok && this.activeChatUserId === userId) {
        container.innerHTML = '';
        if (messages.length === 0) {
          container.innerHTML = `<div class="chat-empty-log">This is the beginning of your echo history with @${document.getElementById('chat-header-name').textContent.substring(1)}.</div>`;
          return;
        }

        messages.forEach(msg => {
          const isSentByMe = msg.sender.toString() === (this.currentUser.id || this.currentUser._id).toString();
          const bubble = document.createElement('div');
          bubble.className = `message-bubble ${isSentByMe ? 'sent' : 'received'}`;
          
          const time = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

          bubble.innerHTML = `
            <p class="bubble-text">${this.escapeHTML(msg.contentText)}</p>
            <span class="bubble-time">${time}</span>
          `;
          container.appendChild(bubble);
        });

        if (shouldScroll) {
          container.scrollTop = container.scrollHeight;
        }
      }
    } catch (e) {
      console.error('Error fetching conversation:', e);
    }
  }

  async pollActiveChatLog() {
    if (this.currentView === 'messages' && this.activeChatUserId) {
      // Quietly poll in background and append
      const container = document.getElementById('chat-messages-log-container');
      const wasAtBottom = container.scrollHeight - container.clientHeight <= container.scrollTop + 50;

      try {
        const response = await fetch(`/api/messages/${this.activeChatUserId}`);
        const messages = await response.json();
        
        if (response.ok && this.activeChatUserId) {
          const existingCount = container.querySelectorAll('.message-bubble').length;
          if (messages.length !== existingCount) {
            this.loadConversation(this.activeChatUserId, wasAtBottom);
            
            // Also update contact preview
            this.loadChatContacts();
          }
        }
      } catch (e) {
        // Quietly fail
      }
    }
  }

  async sendDirectMessage(e) {
    e.preventDefault();
    const input = document.getElementById('chat-message-input');
    const contentText = input.value;
    const recipientId = this.activeChatUserId;

    if (!contentText || contentText.trim() === '' || !recipientId) return;

    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientId, contentText })
      });
      
      if (response.ok) {
        input.value = '';
        
        // Immediately reload conversation and contacts preview
        this.loadConversation(recipientId, true);
        this.loadChatContacts();
      } else {
        const data = await response.json();
        this.showToast(data.error || 'Failed to send message', 'error');
      }
    } catch (error) {
      this.showToast('Network error sending message', 'error');
    }
  }

  /* ==========================================================================
     SETTINGS / EDIT PROFILE
     ========================================================================== */
  loadSettingsFields() {
    if (!this.currentUser) return;
    document.getElementById('settings-username').value = this.currentUser.username;
    document.getElementById('settings-email').value = this.currentUser.email;
    document.getElementById('settings-bio').value = this.currentUser.bio || '';
    document.getElementById('settings-password').value = '';
    
    // Clear preview
    const preview = document.getElementById('settings-avatar-preview');
    const container = document.getElementById('settings-avatar-preview-container');
    document.getElementById('settings-avatar-file-name').textContent = "No file chosen";
    
    if (this.currentUser.profilePictureUrl && this.currentUser.profilePictureUrl !== '') {
      preview.src = this.currentUser.profilePictureUrl;
      container.classList.remove('hidden');
    } else {
      preview.src = '';
      container.classList.add('hidden');
    }
  }

  async handleSaveSettings(e) {
    e.preventDefault();
    
    const username = document.getElementById('settings-username').value;
    const email = document.getElementById('settings-email').value;
    const bio = document.getElementById('settings-bio').value;
    const password = document.getElementById('settings-password').value;

    const formData = new FormData();
    formData.append('username', username);
    formData.append('email', email);
    formData.append('bio', bio);
    if (password && password.trim() !== '') {
      formData.append('password', password);
    }
    if (this.settingsAvatarFile) {
      formData.append('profilePicture', this.settingsAvatarFile);
    }

    try {
      const response = await fetch('/api/users/update', {
        method: 'PUT',
        body: formData // Sends multipart/form-data
      });
      const data = await response.json();

      if (response.ok) {
        this.showToast('Profile updated successfully!', 'success');
        this.currentUser = data.user;
        this.settingsAvatarFile = null;
        this.setupUserUI();
        this.navigateTo('feed');
      } else {
        this.showToast(data.error || 'Failed to save settings', 'error');
      }
    } catch (error) {
      this.showToast('Network error saving profile settings', 'error');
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
