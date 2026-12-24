// CSS animations are handled in index.css; scrolling started from JavaScript has to ask for itself.
export const scrollBehavior = () => (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 'auto' : 'smooth')
