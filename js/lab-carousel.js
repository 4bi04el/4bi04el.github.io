'use strict';

function initBannerRotator(carousel, env = {}) {
    if (!carousel) return null;
    const doc = env.document || document;
    const win = env.window || window;
    const setEvery = env.setInterval || setInterval;
    const clearEvery = env.clearInterval || clearInterval;
    const setLater = env.setTimeout || setTimeout;
    const clearLater = env.clearTimeout || clearTimeout;
    const slides = [...carousel.querySelectorAll('[data-banner-slide]')];
    const previous = carousel.querySelector('[data-banner-previous]');
    const next = carousel.querySelector('[data-banner-next]');
    if (slides.length < 2 || !previous || !next) return null;

    const reducedMotion = win.matchMedia('(prefers-reduced-motion: reduce)');
    let active = 0;
    let timer = null;
    let resumeTimer = null;
    let interacting = false;
    let pointerInside = false;
    let focusInside = false;
    let touchStart = null;
    let suppressClick = false;
    let clickSuppressionTimer = null;

    function show(index) {
        active = (index + slides.length) % slides.length;
        slides.forEach((slide, i) => {
            const selected = i === active;
            slide.classList.toggle('is-active', selected);
            slide.setAttribute('aria-hidden', String(!selected));
            slide.inert = !selected;
            for (const target of slide.querySelectorAll?.('a[href], button, input, select, textarea, [tabindex]') || []) {
                if (!selected) {
                    if (!target.hasAttribute('data-carousel-tabindex')) {
                        target.dataset.carouselTabindex = target.getAttribute('tabindex') ?? '';
                        target.setAttribute('data-carousel-tabindex', 'saved');
                    }
                    target.setAttribute('tabindex', '-1');
                } else if (target.hasAttribute('data-carousel-tabindex')) {
                    const original = target.dataset.carouselTabindex;
                    if (original === '') target.removeAttribute('tabindex');
                    else target.setAttribute('tabindex', original);
                    delete target.dataset.carouselTabindex;
                }
            }
        });
    }
    function stop() {
        if (timer !== null) clearEvery(timer);
        timer = null;
    }
    function start() {
        stop();
        if (!doc.hidden && !interacting && !reducedMotion.matches) timer = setEvery(() => show(active + 1), 8000);
    }
    function pauseForInteraction() {
        interacting = true;
        stop();
        if (resumeTimer !== null) clearLater(resumeTimer);
        resumeTimer = setLater(() => {
            resumeTimer = null;
            if (!pointerInside && !focusInside) { interacting = false; start(); }
        }, 8000);
    }
    function resumeInteraction() {
        interacting = false;
        if (resumeTimer !== null) clearLater(resumeTimer);
        resumeTimer = null;
        start();
    }
    const onPrevious = () => { show(active - 1); pauseForInteraction(); };
    const onNext = () => { show(active + 1); pauseForInteraction(); };
    const onVisibility = () => doc.hidden ? stop() : start();
    const onMotion = () => start();
    const onPointerEnter = () => { pointerInside = true; pauseForInteraction(); };
    const onPointerLeave = () => { pointerInside = false; if (!focusInside) resumeInteraction(); };
    const onFocusIn = () => { focusInside = true; pauseForInteraction(); };
    const onFocusOut = event => {
        if (!carousel.contains(event.relatedTarget)) {
            focusInside = false;
            if (!pointerInside) resumeInteraction();
        }
    };
    const onKeydown = event => {
        if (event.key === 'ArrowLeft') { event.preventDefault(); onPrevious(); }
        else if (event.key === 'ArrowRight') { event.preventDefault(); onNext(); }
    };
    const onPointerDown = event => {
        if (event.pointerType !== 'touch') return;
        touchStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
        carousel.setPointerCapture?.(event.pointerId);
    };
    const onPointerUp = event => {
        if (!touchStart || event.pointerId !== touchStart.id) return;
        const deltaX = event.clientX - touchStart.x;
        const deltaY = event.clientY - touchStart.y;
        touchStart = null;
        if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY) * 1.2) return;
        show(active + (deltaX < 0 ? 1 : -1));
        pauseForInteraction();
        suppressClick = true;
        if (clickSuppressionTimer !== null) clearLater(clickSuppressionTimer);
        clickSuppressionTimer = setLater(() => { suppressClick = false; clickSuppressionTimer = null; }, 500);
    };
    const onPointerCancel = () => { touchStart = null; };
    const onClick = event => {
        if (suppressClick && event.target.closest?.('a[href]')) {
            event.preventDefault();
            event.stopPropagation();
            suppressClick = false;
            if (clickSuppressionTimer !== null) clearLater(clickSuppressionTimer);
            clickSuppressionTimer = null;
        }
    };

    show(0);
    previous.addEventListener('click', onPrevious);
    next.addEventListener('click', onNext);
    carousel.addEventListener('pointerenter', onPointerEnter);
    carousel.addEventListener('pointerleave', onPointerLeave);
    carousel.addEventListener('focusin', onFocusIn);
    carousel.addEventListener('focusout', onFocusOut);
    carousel.addEventListener('keydown', onKeydown);
    carousel.addEventListener('pointerdown', onPointerDown);
    carousel.addEventListener('pointerup', onPointerUp);
    carousel.addEventListener('pointercancel', onPointerCancel);
    carousel.addEventListener('click', onClick, true);
    doc.addEventListener('visibilitychange', onVisibility);
    reducedMotion.addEventListener?.('change', onMotion);
    start();

    return { show, start, stop, destroy() {
        stop();
        if (resumeTimer !== null) clearLater(resumeTimer);
        if (clickSuppressionTimer !== null) clearLater(clickSuppressionTimer);
        previous.removeEventListener('click', onPrevious);
        next.removeEventListener('click', onNext);
        carousel.removeEventListener('pointerenter', onPointerEnter);
        carousel.removeEventListener('pointerleave', onPointerLeave);
        carousel.removeEventListener('focusin', onFocusIn);
        carousel.removeEventListener('focusout', onFocusOut);
        carousel.removeEventListener('keydown', onKeydown);
        carousel.removeEventListener('pointerdown', onPointerDown);
        carousel.removeEventListener('pointerup', onPointerUp);
        carousel.removeEventListener('pointercancel', onPointerCancel);
        carousel.removeEventListener('click', onClick, true);
        doc.removeEventListener('visibilitychange', onVisibility);
        reducedMotion.removeEventListener?.('change', onMotion);
    } };
}

if (typeof module !== 'undefined' && module.exports) module.exports = { initBannerRotator };
else document.querySelectorAll('[data-banner-rotator]').forEach(node => initBannerRotator(node));
