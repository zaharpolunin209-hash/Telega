// ==================== Глобальные переменные ====================
let currentUser = null;
let users = [];
let contacts = [];
let friendRequests = [];
let chats = [];
let messages = [];
let currentChat = null;
let verificationCode = null;
let timerInterval = null;
let pendingEmail = null;

// Для фото профиля
let currentAvatarFile = null;
let currentAvatarBase64 = null;

// Для голосовых сообщений
let mediaRecorder = null;
let audioChunks = [];
let isRecording = false;
let recordingTimer = null;
let recordingSeconds = 0;

// Для отправки фото
let currentImageFile = null;
let imageUploadProgress = null;

// Для статусов онлайн
let lastSeenInterval = null;

// Для real-time обновлений
let messageUpdateInterval = null;
let lastMessagesCount = 0;
let lastChatsCount = 0;
let lastRequestsCount = 0;

// EmailJS конфигурация - ЗАМЕНИТЕ НА СВОИ ДАННЫЕ
const EMAILJS_CONFIG = {
    PUBLIC_KEY: 'YOUR_PUBLIC_KEY',
    SERVICE_ID: 'YOUR_SERVICE_ID',
    TEMPLATE_ID: 'YOUR_TEMPLATE_ID'
};

// ==================== Инициализация ====================
document.addEventListener('DOMContentLoaded', () => {
    console.log('Приложение загружено');
    
    if (EMAILJS_CONFIG.PUBLIC_KEY !== 'YOUR_PUBLIC_KEY') {
        emailjs.init(EMAILJS_CONFIG.PUBLIC_KEY);
    }
    
    loadFromStorage();
    
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        updateUserOnlineStatus(currentUser.id, true);
        showMainScreen();
    } else {
        showWelcomeScreen();
    }
    
    addEventListeners();
    initTheme();
    createImageViewer();
    startLastSeenUpdater();
    startMessageUpdater();
});

function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-theme');
        updateThemeIcon('dark');
    } else {
        updateThemeIcon('light');
    }
}

function updateThemeIcon(theme) {
    const themeIcon = document.getElementById('theme-toggle');
    if (themeIcon) {
        if (theme === 'dark') {
            themeIcon.classList.remove('fa-moon');
            themeIcon.classList.add('fa-sun');
        } else {
            themeIcon.classList.remove('fa-sun');
            themeIcon.classList.add('fa-moon');
        }
    }
}

function loadFromStorage() {
    try {
        const savedUsers = localStorage.getItem('users');
        const savedContacts = localStorage.getItem('contacts');
        const savedRequests = localStorage.getItem('friendRequests');
        const savedChats = localStorage.getItem('chats');
        const savedMessages = localStorage.getItem('messages');
        
        users = savedUsers ? JSON.parse(savedUsers) : [];
        contacts = savedContacts ? JSON.parse(savedContacts) : [];
        friendRequests = savedRequests ? JSON.parse(savedRequests) : [];
        chats = savedChats ? JSON.parse(savedChats) : [];
        messages = savedMessages ? JSON.parse(savedMessages) : [];
        
        console.log('Данные загружены');
    } catch (e) {
        console.error('Ошибка загрузки из localStorage:', e);
        users = [];
        contacts = [];
        friendRequests = [];
        chats = [];
        messages = [];
    }
}

function saveToStorage() {
    try {
        localStorage.setItem('users', JSON.stringify(users));
        localStorage.setItem('contacts', JSON.stringify(contacts));
        localStorage.setItem('friendRequests', JSON.stringify(friendRequests));
        localStorage.setItem('chats', JSON.stringify(chats));
        localStorage.setItem('messages', JSON.stringify(messages));
        
        if (currentUser) {
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
        }
    } catch (e) {
        console.error('Ошибка сохранения в localStorage:', e);
    }
}

function addEventListeners() {
    document.getElementById('show-register-btn')?.addEventListener('click', () => {
        showRegisterStep1();
    });
    
    document.getElementById('show-login-btn')?.addEventListener('click', () => {
        showLoginScreen();
    });
    
    document.getElementById('register-step1-form')?.addEventListener('submit', handleRegisterStep1);
    document.getElementById('register-step2-form')?.addEventListener('submit', handleRegisterStep2);
    document.getElementById('resend-code')?.addEventListener('click', resendCode);
    
    document.querySelectorAll('.code-input').forEach((input, index, inputs) => {
        input.addEventListener('input', (e) => {
            if (e.target.value.length === 1 && index < inputs.length - 1) {
                inputs[index + 1].focus();
            }
        });
        
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace' && !e.target.value && index > 0) {
                inputs[index - 1].focus();
            }
        });
    });
    
    document.getElementById('register-step3-form')?.addEventListener('submit', handleRegisterStep3);
    document.getElementById('login-form')?.addEventListener('submit', handleLogin);
    document.getElementById('reg-username')?.addEventListener('input', checkUsername);
    document.getElementById('user-search-input')?.addEventListener('input', searchAllUsers);
    document.getElementById('user-search-input')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') searchAllUsers();
    });
    document.getElementById('contacts-search')?.addEventListener('input', searchContacts);
    document.getElementById('chat-search')?.addEventListener('input', searchChats);
    document.getElementById('send-message-btn')?.addEventListener('click', sendMessage);
    document.getElementById('message-input')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendMessage();
    });
    
    document.getElementById('image-upload')?.addEventListener('change', handleImageUpload);
    
    document.addEventListener('click', function(event) {
        const attachBtn = document.getElementById('attach-btn');
        const attachMenu = document.getElementById('attach-menu');
        const chatMenu = document.getElementById('chat-menu');
        
        if (attachBtn && attachMenu && !attachBtn.contains(event.target) && !attachMenu.contains(event.target)) {
            attachMenu.style.display = 'none';
        }
        
        if (chatMenu && !event.target.closest('.chat-menu-btn') && !event.target.closest('.chat-menu')) {
            chatMenu.style.display = 'none';
        }
    });
    
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            closeImageViewer();
            document.getElementById('chat-menu').style.display = 'none';
            document.getElementById('attach-menu').style.display = 'none';
        }
    });
    
    window.addEventListener('beforeunload', () => {
        if (currentUser) {
            updateUserOnlineStatus(currentUser.id, false);
        }
    });
}

// ==================== REAL-TIME ОБНОВЛЕНИЯ ====================
function startMessageUpdater() {
    if (messageUpdateInterval) clearInterval(messageUpdateInterval);
    
    messageUpdateInterval = setInterval(() => {
        if (currentUser) {
            checkForUpdates();
        }
    }, 2000);
}

function checkForUpdates() {
    if (currentChat) {
        const currentMessages = messages.filter(m => m.chatId === currentChat.id);
        if (currentMessages.length !== lastMessagesCount) {
            lastMessagesCount = currentMessages.length;
            loadMessages(currentChat.id, true);
        }
    }
    
    if (chats.length !== lastChatsCount) {
        lastChatsCount = chats.length;
        loadChats();
    }
    
    const incomingRequests = friendRequests.filter(r => 
        r.toUserId === currentUser.id && r.status === 'pending'
    ).length;
    
    if (incomingRequests !== lastRequestsCount) {
        lastRequestsCount = incomingRequests;
        updateRequestsBadge(incomingRequests);
    }
}

function updateRequestsBadge(count) {
    const badgeSpan = document.getElementById('requests-badge');
    const requestsCount = document.getElementById('requests-count');
    
    if (badgeSpan) {
        const badge = badgeSpan.querySelector('.badge');
        if (badge) {
            if (count > 0) {
                badge.style.display = 'flex';
                badge.textContent = count;
            } else {
                badge.style.display = 'none';
            }
        }
    }
    
    if (requestsCount) {
        requestsCount.textContent = count;
    }
}

// ==================== Управление статусами онлайн ====================
function updateUserOnlineStatus(userId, isOnline) {
    const userIndex = users.findIndex(u => u.id === userId);
    if (userIndex !== -1) {
        users[userIndex].online = isOnline;
        users[userIndex].lastSeen = new Date().toISOString();
        saveToStorage();
        
        if (currentUser) {
            if (currentChat) {
                const otherUserId = currentChat.participants.find(id => id !== currentUser.id);
                if (otherUserId === userId) {
                    updateChatHeader();
                }
            }
            loadChats();
            loadContacts();
        }
    }
}

function startLastSeenUpdater() {
    if (lastSeenInterval) clearInterval(lastSeenInterval);
    lastSeenInterval = setInterval(() => {
        if (currentUser) {
            updateLastSeenTexts();
        }
    }, 60000);
}

function updateLastSeenTexts() {
    document.querySelectorAll('.last-seen').forEach(el => {
        const userId = el.dataset.userId;
        if (userId) {
            const user = users.find(u => u.id == userId);
            if (user && !user.online) {
                el.textContent = `был(а) ${formatLastSeen(user.lastSeen)}`;
            }
        }
    });
}

function formatLastSeen(lastSeen) {
    if (!lastSeen) return 'никогда';
    
    const now = new Date();
    const last = new Date(lastSeen);
    const diffMs = now - last;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'только что';
    if (diffMins < 60) return `${diffMins} ${getMinutesWord(diffMins)} назад`;
    if (diffHours < 24) return `${diffHours} ${getHoursWord(diffHours)} назад`;
    if (diffDays < 7) return `${diffDays} ${getDaysWord(diffDays)} назад`;
    
    return last.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function getMinutesWord(minutes) {
    if (minutes % 10 === 1 && minutes % 100 !== 11) return 'минуту';
    if ([2,3,4].includes(minutes % 10) && ![12,13,14].includes(minutes % 100)) return 'минуты';
    return 'минут';
}

function getHoursWord(hours) {
    if (hours % 10 === 1 && hours % 100 !== 11) return 'час';
    if ([2,3,4].includes(hours % 10) && ![12,13,14].includes(hours % 100)) return 'часа';
    return 'часов';
}

function getDaysWord(days) {
    if (days % 10 === 1 && days % 100 !== 11) return 'день';
    if ([2,3,4].includes(days % 10) && ![12,13,14].includes(days % 100)) return 'дня';
    return 'дней';
}

// ==================== ПОИСК ПОЛЬЗОВАТЕЛЕЙ ====================
window.showUserSearch = function() {
    console.log('Открываем поиск пользователей');
    hideAllScreens();
    document.getElementById('search-users-screen').classList.add('active');
    
    const searchInput = document.getElementById('user-search-input');
    const resultsEl = document.getElementById('user-search-results');
    
    if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
    }
    
    if (resultsEl) {
        resultsEl.innerHTML = '<p class="hint" style="text-align: center; padding: 20px;">Введите никнейм для поиска</p>';
    }
};

window.hideUserSearch = function() {
    showMainScreen();
};

function searchAllUsers() {
    const query = document.getElementById('user-search-input').value.toLowerCase().trim();
    const resultsEl = document.getElementById('user-search-results');
    
    if (!currentUser) return;
    
    if (!query) {
        resultsEl.innerHTML = '<p class="hint" style="text-align: center; padding: 20px;">Введите никнейм для поиска</p>';
        return;
    }
    
    const results = users.filter(u => 
        u.id !== currentUser.id && 
        u.username.toLowerCase().includes(query)
    );
    
    if (results.length === 0) {
        resultsEl.innerHTML = `
            <div class="no-results">
                <i class="fas fa-search" style="font-size: 3rem; margin-bottom: 15px; opacity: 0.5;"></i>
                <p>Пользователь "${query}" не найден</p>
                <p class="hint">Попробуйте другой никнейм</p>
            </div>
        `;
        return;
    }
    
    let html = '';
    results.forEach(user => {
        let avatarHtml;
        if (user.avatarUrl) {
            avatarHtml = `<img src="${user.avatarUrl}" alt="Avatar">`;
        } else {
            avatarHtml = user.avatar || user.username[0].toUpperCase();
        }
        
        const isFriend = contacts.some(c => c.userId === currentUser.id && c.contactId === user.id);
        const hasPendingRequest = friendRequests.some(r => 
            (r.fromUserId === currentUser.id && r.toUserId === user.id && r.status === 'pending') ||
            (r.fromUserId === user.id && r.toUserId === currentUser.id && r.status === 'pending')
        );
        const chatExists = chats.some(c => 
            c.participants.includes(currentUser.id) && 
            c.participants.includes(user.id)
        );
        
        let actionButtons = '';
        
        if (isFriend) {
            actionButtons = `
                <button class="btn btn-success small" onclick="startChatWithUser(${user.id})">
                    <i class="fas fa-comment"></i> Написать
                </button>
            `;
        } else if (hasPendingRequest) {
            const isOutgoing = friendRequests.some(r => 
                r.fromUserId === currentUser.id && r.toUserId === user.id && r.status === 'pending'
            );
            
            if (isOutgoing) {
                actionButtons = `
                    <button class="btn btn-secondary small" disabled>
                        <i class="fas fa-clock"></i> Заявка отправлена
                    </button>
                `;
            } else {
                const request = friendRequests.find(r => 
                    r.fromUserId === user.id && r.toUserId === currentUser.id && r.status === 'pending'
                );
                actionButtons = `
                    <button class="btn btn-success small" onclick="acceptFriendRequest(${request.id}, ${user.id})">
                        <i class="fas fa-check"></i> Принять
                    </button>
                `;
            }
        } else {
            actionButtons = `
                <button class="btn btn-primary small" onclick="sendFriendRequest(${user.id})">
                    <i class="fas fa-user-plus"></i> В друзья
                </button>
            `;
        }
        
        const chatButton = chatExists ? 
            `<button class="btn btn-secondary small" onclick="startChatWithUser(${user.id})">
                <i class="fas fa-comment"></i> Чат
            </button>` :
            `<button class="btn btn-secondary small" onclick="startChatWithUser(${user.id})">
                <i class="fas fa-paper-plane"></i> Написать
            </button>`;
        
        html += `
            <div class="search-item">
                <div class="search-avatar" style="position: relative;" onclick="viewUserProfileDirect(${user.id})">
                    ${avatarHtml}
                    ${user.online ? '<span class="online-status online"></span>' : '<span class="online-status offline"></span>'}
                </div>
                <div class="search-info" onclick="viewUserProfileDirect(${user.id})">
                    <div class="search-name">${user.username}</div>
                    ${!user.online ? `<div class="last-seen" data-user-id="${user.id}">был(а) ${formatLastSeen(user.lastSeen)}</div>` : '<div class="last-seen" style="color: #4caf50;">в сети</div>'}
                </div>
                <div style="display: flex; gap: 5px;">
                    ${actionButtons}
                    ${chatButton}
                </div>
            </div>
        `;
    });
    
    resultsEl.innerHTML = html;
}

window.startChatWithUser = function(userId) {
    let chat = chats.find(c => 
        c.participants.includes(currentUser.id) && 
        c.participants.includes(userId)
    );
    
    if (!chat) {
        chat = {
            id: Date.now(),
            participants: [currentUser.id, userId],
            createdAt: new Date().toISOString()
        };
        chats.push(chat);
        saveToStorage();
    }
    
    showChat(chat.id);
};

window.viewUserProfileDirect = function(userId) {
    const otherUser = users.find(u => u.id === userId);
    if (!otherUser) return;
    
    hideAllScreens();
    document.getElementById('user-profile-screen').classList.add('active');
    
    const profileContent = document.getElementById('user-profile-content');
    
    let avatarHtml;
    if (otherUser.avatarUrl) {
        avatarHtml = `<img src="${otherUser.avatarUrl}" alt="Avatar">`;
    } else {
        avatarHtml = otherUser.avatar || otherUser.username[0].toUpperCase();
    }
    
    const isFriend = contacts.some(c => 
        c.userId === currentUser.id && c.contactId === otherUser.id
    );
    
    const hasPendingRequest = friendRequests.some(r => 
        r.fromUserId === currentUser.id && 
        r.toUserId === otherUser.id && 
        r.status === 'pending'
    );
    
    const hasIncomingRequest = friendRequests.some(r => 
        r.fromUserId === otherUser.id && 
        r.toUserId === currentUser.id && 
        r.status === 'pending'
    );
    
    const statusText = otherUser.online ? 
        '<span style="color: #4caf50;">● Онлайн</span>' : 
        `<span style="color: #999;">● Был(а) ${formatLastSeen(otherUser.lastSeen)}</span>`;
    
    let actionButtons = '';
    if (isFriend) {
        actionButtons = `
            <button class="btn btn-danger" onclick="removeFriend(${otherUser.id})">
                <i class="fas fa-user-minus"></i> Удалить из друзей
            </button>
            <button class="btn btn-primary" onclick="startChatWithUser(${otherUser.id})">
                <i class="fas fa-comment"></i> Написать сообщение
            </button>
        `;
    } else if (hasPendingRequest) {
        actionButtons = `
            <button class="btn btn-secondary" disabled>
                <i class="fas fa-clock"></i> Заявка отправлена
            </button>
        `;
    } else if (hasIncomingRequest) {
        const request = friendRequests.find(r => 
            r.fromUserId === otherUser.id && 
            r.toUserId === currentUser.id && 
            r.status === 'pending'
        );
        actionButtons = `
            <button class="btn btn-success" onclick="acceptFriendRequest(${request.id}, ${otherUser.id})">
                <i class="fas fa-check"></i> Принять заявку
            </button>
            <button class="btn btn-danger" onclick="declineFriendRequest(${request.id})">
                <i class="fas fa-times"></i> Отклонить
            </button>
        `;
    } else {
        actionButtons = `
            <button class="btn btn-primary" onclick="sendFriendRequest(${otherUser.id})">
                <i class="fas fa-user-plus"></i> Добавить в друзья
            </button>
        `;
    }
    
    profileContent.innerHTML = `
        <div class="profile-avatar">${avatarHtml}</div>
        <div class="profile-name">${otherUser.username}</div>
        <div class="profile-status">${statusText}</div>
        ${otherUser.bio ? `<div class="profile-bio">${otherUser.bio}</div>` : ''}
        <div class="profile-stats">
            <div class="stat">
                <div class="stat-value">ID: ${otherUser.id}</div>
                <div class="stat-label">Пользователь</div>
            </div>
        </div>
        <div class="profile-actions">
            ${actionButtons}
            <button class="btn btn-secondary" onclick="hideUserProfile()">
                <i class="fas fa-arrow-left"></i> Назад
            </button>
        </div>
    `;
};

// ==================== Управление заявками в друзья ====================
window.showFriendRequests = function() {
    hideAllScreens();
    document.getElementById('friend-requests-screen').classList.add('active');
    loadFriendRequests();
};

window.hideFriendRequests = function() {
    showMainScreen();
};

function loadFriendRequests() {
    const requestsList = document.getElementById('requests-list');
    
    if (!requestsList) return;
    
    const incomingRequests = friendRequests.filter(r => 
        r.toUserId === currentUser.id && r.status === 'pending'
    );
    
    updateRequestsBadge(incomingRequests.length);
    
    if (incomingRequests.length === 0) {
        requestsList.innerHTML = `
            <div class="no-requests">
                <p>Нет новых заявок в друзья</p>
            </div>
        `;
        return;
    }
    
    let html = '';
    incomingRequests.forEach(request => {
        const fromUser = users.find(u => u.id === request.fromUserId);
        if (!fromUser) return;
        
        let avatarHtml;
        if (fromUser.avatarUrl) {
            avatarHtml = `<img src="${fromUser.avatarUrl}" alt="Avatar">`;
        } else {
            avatarHtml = fromUser.avatar || fromUser.username[0].toUpperCase();
        }
        
        html += `
            <div class="request-item" id="request-${request.id}">
                <div class="request-avatar" style="position: relative;">
                    ${avatarHtml}
                    ${fromUser.online ? '<span class="online-status online"></span>' : ''}
                </div>
                <div class="request-info">
                    <div class="request-name">${fromUser.username}</div>
                    <div class="request-actions">
                        <button class="accept-btn" onclick="acceptFriendRequest(${request.id}, ${fromUser.id})">
                            <i class="fas fa-check"></i> Принять
                        </button>
                        <button class="decline-btn" onclick="declineFriendRequest(${request.id})">
                            <i class="fas fa-times"></i> Отклонить
                        </button>
                    </div>
                </div>
            </div>
        `;
    });
    
    requestsList.innerHTML = html;
}

window.acceptFriendRequest = function(requestId, fromUserId) {
    const requestIndex = friendRequests.findIndex(r => r.id === requestId);
    if (requestIndex !== -1) {
        friendRequests[requestIndex].status = 'accepted';
    }
    
    if (!contacts.some(c => c.userId === currentUser.id && c.contactId === fromUserId)) {
        contacts.push({
            id: Date.now(),
            userId: currentUser.id,
            contactId: fromUserId,
            createdAt: new Date().toISOString()
        });
        
        contacts.push({
            id: Date.now() + 1,
            userId: fromUserId,
            contactId: currentUser.id,
            createdAt: new Date().toISOString()
        });
    }
    
    if (!chats.some(c => 
        c.participants.includes(currentUser.id) && 
        c.participants.includes(fromUserId)
    )) {
        chats.push({
            id: Date.now(),
            participants: [currentUser.id, fromUserId],
            createdAt: new Date().toISOString()
        });
    }
    
    saveToStorage();
    loadFriendRequests();
    loadContacts();
    alert('Заявка принята! Теперь вы друзья');
};

window.declineFriendRequest = function(requestId) {
    if (confirm('Отклонить заявку?')) {
        const requestIndex = friendRequests.findIndex(r => r.id === requestId);
        if (requestIndex !== -1) {
            friendRequests.splice(requestIndex, 1);
            saveToStorage();
            loadFriendRequests();
        }
    }
};

window.sendFriendRequest = function(toUserId) {
    if (toUserId === currentUser.id) {
        alert('Нельзя отправить заявку самому себе');
        return;
    }
    
    if (friendRequests.some(r => 
        r.fromUserId === currentUser.id && 
        r.toUserId === toUserId && 
        r.status === 'pending'
    )) {
        alert('Заявка уже отправлена');
        return;
    }
    
    const incomingRequest = friendRequests.find(r => 
        r.fromUserId === toUserId && 
        r.toUserId === currentUser.id && 
        r.status === 'pending'
    );
    
    if (incomingRequest) {
        if (confirm('У вас есть входящая заявка от этого пользователя. Принять её?')) {
            acceptFriendRequest(incomingRequest.id, toUserId);
            return;
        }
    }
    
    if (contacts.some(c => c.userId === currentUser.id && c.contactId === toUserId)) {
        alert('Этот пользователь уже у вас в друзьях');
        return;
    }
    
    const newRequest = {
        id: Date.now(),
        fromUserId: currentUser.id,
        toUserId: toUserId,
        status: 'pending',
        createdAt: new Date().toISOString()
    };
    
    friendRequests.push(newRequest);
    saveToStorage();
    
    alert('Заявка в друзья отправлена!');
};

window.removeFriend = function(friendId) {
    if (!confirm('Вы уверены, что хотите удалить пользователя из друзей?')) return;
    
    const contactIndex1 = contacts.findIndex(c => 
        c.userId === currentUser.id && c.contactId === friendId
    );
    if (contactIndex1 !== -1) contacts.splice(contactIndex1, 1);
    
    const contactIndex2 = contacts.findIndex(c => 
        c.userId === friendId && c.contactId === currentUser.id
    );
    if (contactIndex2 !== -1) contacts.splice(contactIndex2, 1);
    
    friendRequests = friendRequests.filter(r => 
        !(r.fromUserId === currentUser.id && r.toUserId === friendId) &&
        !(r.fromUserId === friendId && r.toUserId === currentUser.id)
    );
    
    saveToStorage();
    
    if (currentChat) {
        const otherUserId = currentChat.participants.find(id => id !== currentUser.id);
        if (otherUserId === friendId) {
            loadMessages(currentChat.id);
        }
    }
    
    loadContacts();
    alert('Пользователь удален из друзей');
};

// ==================== Удаление чата ====================
window.toggleChatMenu = function() {
    const menu = document.getElementById('chat-menu');
    menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
};

window.deleteCurrentChat = function() {
    if (!currentChat) return;
    
    if (!confirm('Вы уверены, что хотите удалить этот чат?')) return;
    
    const chatId = currentChat.id;
    const chatIndex = chats.findIndex(c => c.id === chatId);
    
    if (chatIndex !== -1) {
        chats.splice(chatIndex, 1);
        messages = messages.filter(m => m.chatId !== chatId);
        saveToStorage();
        
        currentChat = null;
        document.getElementById('chat-menu').style.display = 'none';
        showMainScreen();
        alert('Чат удален');
    }
};

// ==================== Управление темой ====================
window.toggleTheme = function() {
    const body = document.body;
    if (body.classList.contains('dark-theme')) {
        body.classList.remove('dark-theme');
        localStorage.setItem('theme', 'light');
        updateThemeIcon('light');
    } else {
        body.classList.add('dark-theme');
        localStorage.setItem('theme', 'dark');
        updateThemeIcon('dark');
    }
};

// ==================== Навигация ====================
window.showWelcomeScreen = function() {
    hideAllScreens();
    document.getElementById('welcome-screen')?.classList.add('active');
};

window.showLoginScreen = function() {
    hideAllScreens();
    document.getElementById('login-screen')?.classList.add('active');
};

window.showRegisterStep1 = function() {
    hideAllScreens();
    document.getElementById('register-step1')?.classList.add('active');
};

window.goToStep1 = function() {
    hideAllScreens();
    document.getElementById('register-step1')?.classList.add('active');
};

window.goToStep2 = function() {
    hideAllScreens();
    document.getElementById('register-step2')?.classList.add('active');
};

window.showMainScreen = function() {
    if (!currentUser) {
        showWelcomeScreen();
        return;
    }
    hideAllScreens();
    document.getElementById('main-screen')?.classList.add('active');
    loadChats();
    loadFriendRequests();
};

window.showContacts = function() {
    hideAllScreens();
    document.getElementById('contacts-screen')?.classList.add('active');
    loadContacts();
};

window.hideContacts = function() {
    showMainScreen();
};

window.showProfile = function() {
    hideAllScreens();
    document.getElementById('profile-screen')?.classList.add('active');
    loadProfile();
};

window.hideProfile = function() {
    showMainScreen();
};

window.showChat = function(chatId) {
    currentChat = chats.find(c => c.id === chatId);
    if (!currentChat) return;
    
    hideAllScreens();
    document.getElementById('chat-screen')?.classList.add('active');
    
    updateChatHeader();
    loadMessages(chatId, false);
};

function updateChatHeader() {
    const otherUserId = currentChat.participants.find(id => id !== currentUser.id);
    const otherUser = users.find(u => u.id === otherUserId);
    
    if (otherUser) {
        let avatarHtml;
        if (otherUser.avatarUrl) {
            avatarHtml = `<img src="${otherUser.avatarUrl}" alt="Avatar">`;
        } else {
            avatarHtml = otherUser.avatar || otherUser.username[0].toUpperCase();
        }
        
        const statusHtml = otherUser.online ? 
            '<span class="online-status online"></span>' : 
            '<span class="online-status offline"></span>';
        
        document.getElementById('chat-user-info').innerHTML = `
            <div class="chat-avatar" style="position: relative;">
                ${avatarHtml}
                ${statusHtml}
            </div>
            <div class="chat-info">
                <div class="chat-name">${otherUser.username}</div>
                ${!otherUser.online ? `<div class="last-seen" data-user-id="${otherUser.id}">был(а) ${formatLastSeen(otherUser.lastSeen)}</div>` : ''}
            </div>
        `;
    }
}

window.closeChat = function() {
    currentChat = null;
    lastMessagesCount = 0;
    showMainScreen();
};

window.logout = function() {
    if (currentUser) {
        updateUserOnlineStatus(currentUser.id, false);
    }
    currentUser = null;
    localStorage.removeItem('currentUser');
    showWelcomeScreen();
};

window.switchToRegister = function() {
    showRegisterStep1();
};

window.viewUserProfile = function() {
    if (!currentChat) return;
    
    const otherUserId = currentChat.participants.find(id => id !== currentUser.id);
    viewUserProfileDirect(otherUserId);
};

window.hideUserProfile = function() {
    if (currentChat) {
        showChat(currentChat.id);
    } else {
        showMainScreen();
    }
};

function hideAllScreens() {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
}

// ==================== Регистрация ====================
async function handleRegisterStep1(e) {
    e.preventDefault();
    
    const email = document.getElementById('reg-email').value;
    
    if (!email.endsWith('@gmail.com')) {
        alert('Пожалуйста, используйте Gmail адрес');
        return;
    }
    
    if (users.some(u => u.gmail === email)) {
        alert('Этот Gmail уже зарегистрирован');
        return;
    }
    
    verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    pendingEmail = email;
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Отправка...';
    submitBtn.disabled = true;
    
    try {
        if (EMAILJS_CONFIG.PUBLIC_KEY === 'YOUR_PUBLIC_KEY') {
            console.log('Демо-режим: код', verificationCode);
            alert(`ДЕМО-РЕЖИМ: Ваш код ${verificationCode}`);
        } else {
            await sendVerificationEmail(email, verificationCode);
            alert(`Код подтверждения отправлен на ${email}`);
        }
        
        sessionStorage.setItem('regEmail', email);
        document.getElementById('user-email-display').textContent = email;
        
        hideAllScreens();
        document.getElementById('register-step2').classList.add('active');
        startTimer(300);
        
    } catch (error) {
        console.error('Ошибка отправки email:', error);
        alert('Ошибка при отправке кода. Пожалуйста, попробуйте еще раз.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

async function sendVerificationEmail(email, code) {
    const templateParams = {
        to_email: email,
        code: code
    };
    
    return await emailjs.send(
        EMAILJS_CONFIG.SERVICE_ID,
        EMAILJS_CONFIG.TEMPLATE_ID,
        templateParams
    );
}

function handleRegisterStep2(e) {
    e.preventDefault();
    
    const code = Array.from(document.querySelectorAll('.code-input'))
        .map(input => input.value)
        .join('');
    
    if (code.length !== 6) {
        alert('Введите полный код');
        return;
    }
    
    if (code !== verificationCode) {
        alert('Неверный код');
        return;
    }
    
    clearInterval(timerInterval);
    hideAllScreens();
    document.getElementById('register-step3').classList.add('active');
}

function handleRegisterStep3(e) {
    e.preventDefault();
    
    const username = document.getElementById('reg-username').value;
    const password = document.getElementById('reg-password').value;
    const confirmPassword = document.getElementById('reg-confirm-password').value;
    
    if (!username || !password) {
        alert('Заполните все поля');
        return;
    }
    
    if (password !== confirmPassword) {
        alert('Пароли не совпадают');
        return;
    }
    
    if (password.length < 6) {
        alert('Пароль должен быть не менее 6 символов');
        return;
    }
    
    if (users.some(u => u.username === username)) {
        alert('Это имя уже занято');
        return;
    }
    
    const email = sessionStorage.getItem('regEmail');
    const now = new Date().toISOString();
    
    const newUser = {
        id: Date.now(),
        gmail: email,
        username: username,
        password: password,
        avatar: username[0].toUpperCase(),
        avatarUrl: null,
        bio: '',
        online: true,
        lastSeen: now,
        createdAt: now
    };
    
    users.push(newUser);
    currentUser = newUser;
    saveToStorage();
    showMainScreen();
    sessionStorage.removeItem('regEmail');
}

function checkUsername() {
    const username = document.getElementById('reg-username').value;
    const statusEl = document.getElementById('username-status');
    
    if (!statusEl) return;
    
    if (username.length < 3) {
        statusEl.textContent = 'Минимум 3 символа';
        statusEl.className = 'status-message error';
        return;
    }
    
    const isTaken = users.some(u => u.username === username);
    
    if (isTaken) {
        statusEl.textContent = '❌ Это имя уже занято';
        statusEl.className = 'status-message error';
    } else {
        statusEl.textContent = '✅ Имя свободно';
        statusEl.className = 'status-message success';
    }
}

async function resendCode() {
    if (!pendingEmail) {
        alert('Ошибка: email не найден');
        return;
    }
    
    verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    
    const resendBtn = document.getElementById('resend-code');
    const originalText = resendBtn.textContent;
    resendBtn.textContent = 'Отправка...';
    resendBtn.disabled = true;
    
    try {
        if (EMAILJS_CONFIG.PUBLIC_KEY === 'YOUR_PUBLIC_KEY') {
            console.log('Демо-режим: новый код', verificationCode);
            alert(`ДЕМО-РЕЖИМ: Новый код ${verificationCode}`);
        } else {
            await sendVerificationEmail(pendingEmail, verificationCode);
            alert(`Новый код отправлен на ${pendingEmail}`);
        }
        
        clearInterval(timerInterval);
        startTimer(300);
        
    } catch (error) {
        console.error('Ошибка повторной отправки:', error);
        alert('Ошибка при отправке кода');
    } finally {
        resendBtn.textContent = originalText;
        resendBtn.disabled = false;
    }
}

// ==================== Вход ====================
function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    
    const user = users.find(u => u.gmail === email && u.password === password);
    
    if (user) {
        currentUser = user;
        updateUserOnlineStatus(currentUser.id, true);
        saveToStorage();
        showMainScreen();
    } else {
        alert('Неверный email или пароль');
    }
}

// ==================== Таймер ====================
function startTimer(seconds) {
    const timerEl = document.querySelector('.timer');
    if (!timerEl) return;
    
    let timeLeft = seconds;
    
    clearInterval(timerInterval);
    
    function updateTimer() {
        const minutes = Math.floor(timeLeft / 60);
        const secs = timeLeft % 60;
        timerEl.textContent = `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        
        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            timerEl.textContent = 'Код истек';
        }
        timeLeft--;
    }
    
    updateTimer();
    timerInterval = setInterval(updateTimer, 1000);
}

// ==================== Загрузка данных ====================
function loadChats() {
    const chatsList = document.getElementById('chats-list');
    if (!chatsList || !currentUser) return;
    
    const userChats = chats.filter(chat => chat.participants.includes(currentUser.id));
    lastChatsCount = userChats.length;
    
    if (userChats.length === 0) {
        chatsList.innerHTML = `
            <div class="no-chats">
                <p>У вас пока нет чатов</p>
                <p>Нажмите 🔍 чтобы найти пользователя</p>
            </div>
        `;
        return;
    }
    
    let html = '';
    userChats.forEach(chat => {
        const otherUserId = chat.participants.find(id => id !== currentUser.id);
        const otherUser = users.find(u => u.id === otherUserId);
        if (!otherUser) return;
        
        const lastMessage = messages.filter(m => m.chatId === chat.id).pop();
        
        let avatarHtml;
        if (otherUser.avatarUrl) {
            avatarHtml = `<img src="${otherUser.avatarUrl}" alt="Avatar">`;
        } else {
            avatarHtml = otherUser.avatar || otherUser.username[0].toUpperCase();
        }
        
        const statusHtml = otherUser.online ? 
            '<span class="online-status online"></span>' : 
            '<span class="online-status offline"></span>';
        
        let lastMessageText = 'Нет сообщений';
        if (lastMessage) {
            if (lastMessage.type === 'voice') {
                lastMessageText = '🎤 Голосовое сообщение';
            } else if (lastMessage.type === 'image') {
                lastMessageText = '📷 Фотография';
            } else {
                lastMessageText = lastMessage.content.length > 30 
                    ? lastMessage.content.substring(0, 30) + '...' 
                    : lastMessage.content;
            }
        }
        
        html += `
            <div class="chat-item" onclick="showChat(${chat.id})">
                <div class="chat-avatar" style="position: relative;">
                    ${avatarHtml}
                    ${statusHtml}
                </div>
                <div class="chat-info">
                    <div class="chat-name">${otherUser.username}</div>
                    <div class="chat-last-message">${lastMessageText}</div>
                    ${!otherUser.online ? `<div class="last-seen" data-user-id="${otherUser.id}">был(а) ${formatLastSeen(otherUser.lastSeen)}</div>` : ''}
                </div>
            </div>
        `;
    });
    
    chatsList.innerHTML = html;
}

function searchChats() {
    const query = document.getElementById('chat-search').value.toLowerCase();
    const chatsList = document.getElementById('chats-list');
    
    if (!chatsList || !currentUser) return;
    
    const userChats = chats.filter(chat => chat.participants.includes(currentUser.id));
    
    if (userChats.length === 0) {
        chatsList.innerHTML = `
            <div class="no-chats">
                <p>У вас пока нет чатов</p>
            </div>
        `;
        return;
    }
    
    let filteredChats = userChats;
    if (query) {
        filteredChats = userChats.filter(chat => {
            const otherUserId = chat.participants.find(id => id !== currentUser.id);
            const otherUser = users.find(u => u.id === otherUserId);
            return otherUser && otherUser.username.toLowerCase().includes(query);
        });
    }
    
    if (filteredChats.length === 0) {
        chatsList.innerHTML = '<p class="no-results">Чаты не найдены</p>';
        return;
    }
    
    let html = '';
    filteredChats.forEach(chat => {
        const otherUserId = chat.participants.find(id => id !== currentUser.id);
        const otherUser = users.find(u => u.id === otherUserId);
        if (!otherUser) return;
        
        const lastMessage = messages.filter(m => m.chatId === chat.id).pop();
        
        let avatarHtml;
        if (otherUser.avatarUrl) {
            avatarHtml = `<img src="${otherUser.avatarUrl}" alt="Avatar">`;
        } else {
            avatarHtml = otherUser.avatar || otherUser.username[0].toUpperCase();
        }
        
        const statusHtml = otherUser.online ? 
            '<span class="online-status online"></span>' : 
            '<span class="online-status offline"></span>';
        
        let lastMessageText = 'Нет сообщений';
        if (lastMessage) {
            if (lastMessage.type === 'voice') {
                lastMessageText = '🎤 Голосовое сообщение';
            } else if (lastMessage.type === 'image') {
                lastMessageText = '📷 Фотография';
            } else {
                lastMessageText = lastMessage.content.length > 30 
                    ? lastMessage.content.substring(0, 30) + '...' 
                    : lastMessage.content;
            }
        }
        
        html += `
            <div class="chat-item" onclick="showChat(${chat.id})">
                <div class="chat-avatar" style="position: relative;">
                    ${avatarHtml}
                    ${statusHtml}
                </div>
                <div class="chat-info">
                    <div class="chat-name">${otherUser.username}</div>
                    <div class="chat-last-message">${lastMessageText}</div>
                    ${!otherUser.online ? `<div class="last-seen" data-user-id="${otherUser.id}">был(а) ${formatLastSeen(otherUser.lastSeen)}</div>` : ''}
                </div>
            </div>
        `;
    });
    
    chatsList.innerHTML = html;
}

function loadContacts() {
    const contactsList = document.getElementById('contacts-list');
    if (!contactsList || !currentUser) return;
    
    const userContacts = contacts.filter(c => c.userId === currentUser.id);
    const contactUsers = users.filter(u => userContacts.some(c => c.contactId === u.id));
    
    if (contactUsers.length === 0) {
        contactsList.innerHTML = `
            <div class="no-contacts">
                <p>У вас пока нет друзей</p>
                <p>Нажмите 🔍 чтобы найти пользователей</p>
            </div>
        `;
        return;
    }
    
    let html = '';
    contactUsers.forEach(user => {
        let avatarHtml;
        if (user.avatarUrl) {
            avatarHtml = `<img src="${user.avatarUrl}" alt="Avatar">`;
        } else {
            avatarHtml = user.avatar || user.username[0].toUpperCase();
        }
        
        const statusHtml = user.online ? 
            '<span class="online-status online"></span>' : 
            '<span class="online-status offline"></span>';
        
        html += `
            <div class="contact-item" onclick="startChatWithUser(${user.id})">
                <div class="contact-avatar" style="position: relative;">
                    ${avatarHtml}
                    ${statusHtml}
                </div>
                <div class="contact-info">
                    <div class="contact-name">${user.username}</div>
                    ${!user.online ? `<div class="last-seen" data-user-id="${user.id}">был(а) ${formatLastSeen(user.lastSeen)}</div>` : ''}
                </div>
            </div>
        `;
    });
    
    contactsList.innerHTML = html;
}

function searchContacts() {
    const query = document.getElementById('contacts-search').value.toLowerCase();
    
    if (!currentUser) return;
    
    const userContacts = contacts.filter(c => c.userId === currentUser.id);
    const contactUsers = users.filter(u => 
        userContacts.some(c => c.contactId === u.id) &&
        u.username.toLowerCase().includes(query)
    );
    
    const contactsList = document.getElementById('contacts-list');
    
    if (contactUsers.length === 0) {
        contactsList.innerHTML = '<p class="no-results">Друзья не найдены</p>';
        return;
    }
    
    let html = '';
    contactUsers.forEach(user => {
        let avatarHtml;
        if (user.avatarUrl) {
            avatarHtml = `<img src="${user.avatarUrl}" alt="Avatar">`;
        } else {
            avatarHtml = user.avatar || user.username[0].toUpperCase();
        }
        
        const statusHtml = user.online ? 
            '<span class="online-status online"></span>' : 
            '<span class="online-status offline"></span>';
        
        html += `
            <div class="contact-item" onclick="startChatWithUser(${user.id})">
                <div class="contact-avatar" style="position: relative;">
                    ${avatarHtml}
                    ${statusHtml}
                </div>
                <div class="contact-info">
                    <div class="contact-name">${user.username}</div>
                    ${!user.online ? `<div class="last-seen" data-user-id="${user.id}">был(а) ${formatLastSeen(user.lastSeen)}</div>` : ''}
                </div>
            </div>
        `;
    });
    
    contactsList.innerHTML = html;
}

function loadProfile() {
    const profileContent = document.getElementById('profile-content');
    if (!profileContent || !currentUser) return;
    
    const userContacts = contacts.filter(c => c.userId === currentUser.id).length;
    const userChats = chats.filter(chat => chat.participants.includes(currentUser.id)).length;
    
    let avatarHtml;
    if (currentUser.avatarUrl) {
        avatarHtml = `<img src="${currentUser.avatarUrl}" alt="Avatar">`;
    } else {
        avatarHtml = currentUser.avatar || currentUser.username[0].toUpperCase();
    }
    
    profileContent.innerHTML = `
        <div class="profile-avatar">${avatarHtml}</div>
        <div class="profile-name">${currentUser.username}</div>
        <div class="profile-email">${currentUser.gmail}</div>
        ${currentUser.bio ? `<div class="profile-bio">${currentUser.bio}</div>` : ''}
        <div class="profile-stats">
            <div class="stat">
                <div class="stat-value">${userChats}</div>
                <div class="stat-label">Чаты</div>
            </div>
            <div class="stat">
                <div class="stat-value">${userContacts}</div>
                <div class="stat-label">Друзья</div>
            </div>
        </div>
        <button class="btn btn-secondary" onclick="logout()">Выйти</button>
    `;
}

function loadMessages(chatId, smooth = false) {
    const messagesContainer = document.getElementById('messages-container');
    if (!messagesContainer) return;
    
    const chatMessages = messages.filter(m => m.chatId === chatId);
    const wasAtBottom = messagesContainer.scrollTop + messagesContainer.clientHeight >= messagesContainer.scrollHeight - 100;
    
    if (chatMessages.length === 0) {
        messagesContainer.innerHTML = '<p class="no-messages">Нет сообщений. Напишите первое сообщение!</p>';
        return;
    }
    
    let html = '';
    chatMessages.forEach(msg => {
        const isSent = msg.senderId === currentUser.id;
        
        if (msg.type === 'voice') {
            html += `
                <div class="message ${isSent ? 'sent' : 'received'} voice-message">
                    <div class="voice-message-player">
                        <button onclick="playVoiceMessage('${msg.audioUrl}', this)">
                            <i class="fas fa-play"></i>
                        </button>
                        <div class="voice-waveform">
                            <div class="waveform-progress" style="width: 0%"></div>
                        </div>
                        <span class="voice-time">${msg.duration}</span>
                    </div>
                    <div class="message-time">${new Date(msg.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                </div>
            `;
        } else if (msg.type === 'image') {
            html += `
                <div class="message ${isSent ? 'sent' : 'received'} image-message">
                    <img src="${msg.content}" class="message-image" onclick="openImageViewer('${msg.content}')" alt="Image">
                    <div class="message-time">${new Date(msg.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                </div>
            `;
        } else {
            html += `
                <div class="message ${isSent ? 'sent' : 'received'}">
                    ${msg.content}
                    <div class="message-time">${new Date(msg.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                </div>
            `;
        }
    });
    
    if (smooth) {
        requestAnimationFrame(() => {
            messagesContainer.innerHTML = html;
            if (wasAtBottom) {
                messagesContainer.scrollTop = messagesContainer.scrollHeight;
            }
        });
    } else {
        messagesContainer.innerHTML = html;
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
}

// ==================== Отправка текстовых сообщений ====================
function sendMessage() {
    const input = document.getElementById('message-input');
    const content = input.value.trim();
    
    if (!content || !currentChat) return;
    
    const newMessage = {
        id: Date.now(),
        chatId: currentChat.id,
        senderId: currentUser.id,
        content: content,
        type: 'text',
        createdAt: new Date().toISOString()
    };
    
    messages.push(newMessage);
    lastMessagesCount = messages.filter(m => m.chatId === currentChat.id).length;
    saveToStorage();
    
    input.value = '';
    loadMessages(currentChat.id, false);
    loadChats();
}

window.sendMessage = sendMessage;

// ==================== Отправка фотографий ====================
window.toggleAttachMenu = function() {
    const menu = document.getElementById('attach-menu');
    menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
};

function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    if (file.size > 10 * 1024 * 1024) {
        alert('Файл слишком большой. Максимальный размер 10MB');
        return;
    }
    
    if (!file.type.startsWith('image/')) {
        alert('Пожалуйста, выберите изображение');
        return;
    }
    
    currentImageFile = file;
    showUploadProgress();
    
    const reader = new FileReader();
    reader.onload = function(e) {
        setTimeout(() => {
            sendImageMessage(e.target.result);
            hideUploadProgress();
            document.getElementById('attach-menu').style.display = 'none';
        }, 1500);
    };
    reader.readAsDataURL(file);
    
    event.target.value = '';
}

function showUploadProgress() {
    if (imageUploadProgress) return;
    
    imageUploadProgress = document.createElement('div');
    imageUploadProgress.className = 'upload-progress';
    imageUploadProgress.innerHTML = `
        <div class="progress-spinner"></div>
        <span>Загрузка изображения...</span>
    `;
    
    document.querySelector('.chat-container').appendChild(imageUploadProgress);
}

function hideUploadProgress() {
    if (imageUploadProgress) {
        imageUploadProgress.remove();
        imageUploadProgress = null;
    }
}

function sendImageMessage(imageBase64) {
    if (!currentChat) return;
    
    const newMessage = {
        id: Date.now(),
        chatId: currentChat.id,
        senderId: currentUser.id,
        content: imageBase64,
        type: 'image',
        fileName: currentImageFile?.name || 'image.jpg',
        fileSize: currentImageFile?.size || 0,
        createdAt: new Date().toISOString()
    };
    
    messages.push(newMessage);
    lastMessagesCount = messages.filter(m => m.chatId === currentChat.id).length;
    saveToStorage();
    
    currentImageFile = null;
    loadMessages(currentChat.id, false);
    loadChats();
}

// ==================== Просмотр изображений ====================
function createImageViewer() {
    const viewer = document.createElement('div');
    viewer.className = 'image-viewer-modal';
    viewer.id = 'image-viewer';
    viewer.innerHTML = `
        <div class="viewer-content">
            <img id="viewer-image" src="" alt="Image">
            <button class="close-viewer" onclick="closeImageViewer()">
                <i class="fas fa-times"></i>
            </button>
            <button class="download-btn" onclick="downloadImage()">
                <i class="fas fa-download"></i>
            </button>
        </div>
    `;
    document.body.appendChild(viewer);
}

window.openImageViewer = function(imageSrc) {
    const viewer = document.getElementById('image-viewer');
    const viewerImage = document.getElementById('viewer-image');
    viewerImage.src = imageSrc;
    viewer.classList.add('active');
    window.currentViewImage = imageSrc;
};

window.closeImageViewer = function() {
    document.getElementById('image-viewer').classList.remove('active');
};

window.downloadImage = function() {
    if (!window.currentViewImage) return;
    
    const link = document.createElement('a');
    link.href = window.currentViewImage;
    link.download = 'image-' + Date.now() + '.jpg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

// ==================== Голосовые сообщения ====================
window.toggleVoiceRecording = async function() {
    document.getElementById('attach-menu').style.display = 'none';
    
    if (!isRecording) {
        startVoiceRecording();
    } else {
        stopVoiceRecording();
    }
};

async function startVoiceRecording() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];
        
        mediaRecorder.ondataavailable = event => {
            audioChunks.push(event.data);
        };
        
        mediaRecorder.onstop = () => {
            const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
            const audioUrl = URL.createObjectURL(audioBlob);
            
            window.currentVoiceRecording = {
                blob: audioBlob,
                url: audioUrl,
                duration: formatTime(recordingSeconds)
            };
        };
        
        mediaRecorder.start();
        isRecording = true;
        
        document.getElementById('voice-record-btn')?.classList.add('recording');
        document.getElementById('voice-indicator').style.display = 'flex';
        document.getElementById('message-input').disabled = true;
        
        recordingSeconds = 0;
        updateRecordingTimer();
        recordingTimer = setInterval(() => {
            recordingSeconds++;
            updateRecordingTimer();
        }, 1000);
        
    } catch (error) {
        console.error('Ошибка доступа к микрофону:', error);
        alert('Не удалось получить доступ к микрофону');
    }
}

function stopVoiceRecording() {
    if (mediaRecorder && isRecording) {
        mediaRecorder.stop();
        mediaRecorder.stream.getTracks().forEach(track => track.stop());
        isRecording = false;
        
        document.getElementById('voice-record-btn')?.classList.remove('recording');
        clearInterval(recordingTimer);
    }
}

window.cancelVoiceRecording = function() {
    stopVoiceRecording();
    document.getElementById('voice-indicator').style.display = 'none';
    document.getElementById('message-input').disabled = false;
    window.currentVoiceRecording = null;
};

window.sendVoiceMessage = function() {
    if (!window.currentVoiceRecording || !currentChat) {
        cancelVoiceRecording();
        return;
    }
    
    const newMessage = {
        id: Date.now(),
        chatId: currentChat.id,
        senderId: currentUser.id,
        type: 'voice',
        audioUrl: window.currentVoiceRecording.url,
        duration: window.currentVoiceRecording.duration,
        createdAt: new Date().toISOString()
    };
    
    messages.push(newMessage);
    lastMessagesCount = messages.filter(m => m.chatId === currentChat.id).length;
    saveToStorage();
    
    cancelVoiceRecording();
    loadMessages(currentChat.id, false);
    loadChats();
};

function updateRecordingTimer() {
    document.getElementById('recording-timer').textContent = formatTime(recordingSeconds);
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

window.playVoiceMessage = function(audioUrl, button) {
    const audio = new Audio(audioUrl);
    const player = button.closest('.voice-message-player');
    const progressBar = player.querySelector('.waveform-progress');
    
    button.innerHTML = '<i class="fas fa-pause"></i>';
    
    audio.play();
    
    audio.addEventListener('timeupdate', () => {
        const progress = (audio.currentTime / audio.duration) * 100;
        progressBar.style.width = `${progress}%`;
    });
    
    audio.addEventListener('ended', () => {
        button.innerHTML = '<i class="fas fa-play"></i>';
        progressBar.style.width = '0%';
    });
};

// ==================== Управление профилем и фото ====================
window.toggleEditProfile = function() {
    const modal = document.getElementById('edit-profile-modal');
    const usernameInput = document.getElementById('edit-username');
    const bioInput = document.getElementById('edit-bio');
    const avatarPreview = document.getElementById('modal-avatar-preview');
    const removeBtn = document.getElementById('remove-avatar-btn');
    
    usernameInput.value = currentUser.username;
    bioInput.value = currentUser.bio || '';
    
    if (currentUser.avatarUrl) {
        avatarPreview.innerHTML = `<img src="${currentUser.avatarUrl}" alt="Avatar">`;
        removeBtn.style.display = 'inline-block';
    } else {
        avatarPreview.innerHTML = currentUser.avatar || currentUser.username[0].toUpperCase();
        removeBtn.style.display = 'none';
    }
    
    modal.classList.add('active');
    
    document.getElementById('avatar-upload').onchange = handleAvatarUpload;
};

window.closeEditModal = function() {
    document.getElementById('edit-profile-modal').classList.remove('active');
    currentAvatarFile = null;
    currentAvatarBase64 = null;
};

function handleAvatarUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    if (file.size > 5 * 1024 * 1024) {
        alert('Файл слишком большой. Максимальный размер 5MB');
        return;
    }
    
    if (!file.type.startsWith('image/')) {
        alert('Пожалуйста, выберите изображение');
        return;
    }
    
    currentAvatarFile = file;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        currentAvatarBase64 = e.target.result;
        const avatarPreview = document.getElementById('modal-avatar-preview');
        avatarPreview.innerHTML = `<img src="${e.target.result}" alt="Avatar">`;
        document.getElementById('remove-avatar-btn').style.display = 'inline-block';
    };
    reader.readAsDataURL(file);
}

window.removeAvatar = function() {
    currentAvatarFile = null;
    currentAvatarBase64 = null;
    
    const avatarPreview = document.getElementById('modal-avatar-preview');
    avatarPreview.innerHTML = currentUser.username[0].toUpperCase();
    document.getElementById('remove-avatar-btn').style.display = 'none';
    document.getElementById('avatar-upload').value = '';
};

window.saveProfile = function() {
    const newUsername = document.getElementById('edit-username').value;
    const newBio = document.getElementById('edit-bio').value;
    
    if (newUsername !== currentUser.username) {
        if (users.some(u => u.username === newUsername && u.id !== currentUser.id)) {
            document.getElementById('edit-username-status').textContent = '❌ Это имя уже занято';
            document.getElementById('edit-username-status').className = 'status-message error';
            return;
        }
    }
    
    currentUser.username = newUsername;
    currentUser.bio = newBio;
    
    if (currentAvatarBase64) {
        currentUser.avatarUrl = currentAvatarBase64;
        currentUser.avatar = null;
    } else if (currentAvatarFile === null && currentUser.avatarUrl) {
        currentUser.avatarUrl = null;
        currentUser.avatar = currentUser.username[0].toUpperCase();
    }
    
    const userIndex = users.findIndex(u => u.id === currentUser.id);
    if (userIndex !== -1) {
        users[userIndex] = currentUser;
    }
    
    saveToStorage();
    closeEditModal();
    loadProfile();
    loadChats();
};