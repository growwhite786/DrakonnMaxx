(function () {
    if (typeof window.$ === 'function' && typeof window.$.ajaxSetup === 'function') {
        window.$.ajaxSetup({
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
            xhrFields: { withCredentials: true },
        });
    }

    window.admFetch = async function (url, options) {
        const opts = Object.assign({ credentials: 'same-origin' }, options || {});
        const headers = new Headers(opts.headers || {});
        if (!headers.has('X-Requested-With')) headers.set('X-Requested-With', 'XMLHttpRequest');
        opts.headers = headers;
        const response = await fetch(url, opts);
        if (response.status === 401 && window.location.pathname !== '/admin/login') {
            window.location.href = '/admin/login?next=' + encodeURIComponent(window.location.pathname + window.location.search);
            throw new Error('Session expired');
        }
        return response;
    };

    window.admNotify = function (icon, title, text) {
        if (window.Swal && typeof window.Swal.fire === 'function') {
            return window.Swal.fire({
                icon: icon || 'info',
                title: title || '',
                text: text || '',
                timer: icon === 'success' ? 1800 : undefined,
                showConfirmButton: icon !== 'success',
                confirmButtonColor: '#d49a2a',
            });
        }
        const toast = document.createElement('div');
        toast.className = 'adm-toast adm-toast-' + (icon || 'info');
        toast.textContent = [title, text].filter(Boolean).join(' — ');
        document.body.appendChild(toast);
        requestAnimationFrame(() => toast.classList.add('is-visible'));
        setTimeout(() => {
            toast.classList.remove('is-visible');
            setTimeout(() => toast.remove(), 260);
        }, 3000);
        return Promise.resolve();
    };
})();

$(window).on('load', function () {
    $('#preloader').fadeOut(140);
});

$(document).ready(function () {
    setTimeout(function () { $('#preloader').fadeOut(140); }, 250);
    const path = window.location.pathname;
    $('.adm-nav-link').each(function () {
        const href = $(this).attr('href');
        if (!href) return;
        const isExact = href === path;
        const isDash = (path === '/admin' || path === '/admin/dashboard') && href === '/admin';
        if (isExact || isDash) {
            $(this).addClass('adm-active').attr('aria-current', 'page');
        }
    });
});

$(document).on('click', '.back-to-tops', function () {
    $('html, body').animate({ scrollTop: 0 }, 500);
    return false;
});

function formatMoney(money) {
    const num = Number(money || 0);
    if (!Number.isFinite(num)) return '0';
    return num.toLocaleString('en-IN');
}

function cownDownTimer() {
    const checkID = $('html').attr('data-change');
    let intervalMins = 0;
    if (checkID == 1) intervalMins = 1;
    else if (checkID == 2) intervalMins = 3;
    else if (checkID == 3) intervalMins = 5;
    else if (checkID == 4) intervalMins = 10;
    if (!intervalMins) return;

    const countDownDate = new Date('2030-07-16T23:59:59.999+01:00').getTime();
    const tick = function () {
        const now = Date.now();
        const distance = countDownDate - now;
        if (distance <= 0) return;
        const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
        const minute = Math.ceil(minutes % intervalMins);
        const seconds1 = Math.floor((distance % (1000 * 60)) / 10000);
        const seconds2 = Math.floor(((distance % (1000 * 60)) / 1000) % 10);
        if (checkID != 1) {
            $('.time .time-sub:eq(1)').text(minute);
        }
        $('.time .time-sub:eq(2)').text(seconds1);
        $('.time .time-sub:eq(3)').text(seconds2);
    };
    tick();
    setInterval(tick, 1000);
}

$(document).ready(cownDownTimer);