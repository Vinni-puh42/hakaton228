 // DOM элементы
    const userNameInput = document.getElementById('userName');
    const actionBtn = document.getElementById('actionBtn');
    const resultBlock = document.getElementById('resultBlock');
    const resultText = document.getElementById('resultText');
    const wishInput = document.getElementById('wishInput');
    const sendWishBtn = document.getElementById('sendWishBtn');
    const wishMessage = document.getElementById('wishMessage');
    const friendNameInput = document.getElementById('friendName');
    const getWishBtn = document.getElementById('getWishBtn');
    const friendWishResult = document.getElementById('friendWishResult');

    let currentUserName = '';   // запоминаем последнее успешно зарегистрированное имя

    // Вспомогательная функция для запросов
    async function apiCall(url, method, body = null) {
        const options = {
            method: method,
            headers: { 'Content-Type': 'application/json' }
        };
        if (body) options.body = JSON.stringify(body);
        const response = await fetch(url, options);
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'Ошибка сервера');
        }
        return data;
    }

    // Регистрация / получение подопечного
    async function registerOrGetGift() {
        const name = userNameInput.value.trim();
        if (!name) {
            alert('Пожалуйста, введите ваше имя');
            return;
        }

        try {
            const data = await apiCall('/api/santa/register', 'POST', { name: name });
            // data = { userName, giftFor }
            currentUserName = data.userName;
            const giftFor = data.giftFor;

            if (!giftFor || giftFor === "") {
                resultText.innerHTML = `👋 Привет, <strong>${escapeHtml(currentUserName)}</strong>!<br> ⏳ Пока нет подопечного. Как только присоединится ещё хотя бы один участник, распределение появится. Нажмите кнопку ещё раз позже.`;
            } else {
                resultText.innerHTML = `🎉 Привет, <strong>${escapeHtml(currentUserName)}</strong>!<br> 🎁 Твой тайный друг — <strong>${escapeHtml(giftFor)}</strong>.<br> Не забудь оставить пожелание!`;
            }
            resultBlock.style.display = 'block';
            wishMessage.innerText = '';
            wishInput.value = '';
        } catch (err) {
            alert('Ошибка: ' + err.message);
        }
    }

    // Отправить пожелание
    async function sendWish() {
        if (!currentUserName) {
            alert('Сначала зарегистрируйтесь / получите задание (кнопка выше)');
            return;
        }
        const wish = wishInput.value.trim();
        if (!wish) {
            alert('Напишите своё пожелание :)');
            return;
        }
        try {
            await apiCall('/api/santa/wish', 'POST', { name: currentUserName, wish: wish });
            wishMessage.innerText = '✅ Пожелание сохранено! Теперь твой Тайный Санта сможет его увидеть.';
            wishMessage.style.color = '#2c6e2c';
        } catch (err) {
            wishMessage.innerText = '❌ Ошибка: ' + err.message;
            wishMessage.style.color = '#b91c1c';
        }
    }

    // Получить пожелание по имени (для друга)
    async function getWishForFriend() {
        const friend = friendNameInput.value.trim();
        if (!friend) {
            alert('Введите имя участника, чьё пожелание хотите узнать');
            return;
        }
        try {
            const data = await apiCall(`/api/santa/wish/${encodeURIComponent(friend)}`, 'GET');
            // data = { name, wish }
            const wishText = data.wish && data.wish.trim() !== '' ? data.wish : '😕 Пожелание пока не оставлено.';
            friendWishResult.innerHTML = `<strong>${escapeHtml(data.name)}</strong>: ${escapeHtml(wishText)}`;
        } catch (err) {
            friendWishResult.innerHTML = `<span style="color:#b91c1c;">❌ ${err.message}</span>`;
        }
    }

    // helper для защиты от XSS
    function escapeHtml(str) {
        if (!str) return '';
        return str.replace(/[&<>]/g, function(m) {
            if (m === '&') return '&amp;';
            if (m === '<') return '&lt;';
            if (m === '>') return '&gt;';
            return m;
        }).replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, function(c) {
            return c;
        });
    }

    // Обработчики
    actionBtn.addEventListener('click', registerOrGetGift);
    sendWishBtn.addEventListener('click', sendWish);
    getWishBtn.addEventListener('click', getWishForFriend);

    // Можно также дать возможность нажать Enter в полях
    userNameInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') registerOrGetGift(); });
    wishInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendWish(); });
    friendNameInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') getWishForFriend(); });