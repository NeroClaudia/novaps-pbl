/**
 * NovaPS - Background Slideshow
 * Reusable background crossfade animation.
 */

(() => {
    "use strict";

    const NovaPS = window.NovaPS ||= {};

    function create({
        layerA,
        layerB,
        images,
        gradient = "",
        interval = 5000
    }) {
        if (!layerA || !layerB || !images?.length) {
            return () => { };
        }

        let currentIndex = 0;
        let activeLayer = layerA;
        let inactiveLayer = layerB;
        let timer = null;

        const motionPreference = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        );

        function background(image) {
            const url = `url("${image}")`;

            return gradient
                ? `${gradient}, ${url}`
                : url;
        }

        function next() {
            currentIndex =
                (currentIndex + 1) % images.length;

            inactiveLayer.style.backgroundImage =
                background(images[currentIndex]);

            activeLayer.classList.remove("is-active");
            inactiveLayer.classList.add("is-active");

            [activeLayer, inactiveLayer] = [
                inactiveLayer,
                activeLayer
            ];
        }

        function stop() {
            if (timer !== null) {
                clearInterval(timer);
                timer = null;
            }
        }

        function start() {
            stop();

            if (
                motionPreference.matches ||
                document.hidden ||
                images.length < 2
            ) {
                return;
            }

            timer = setInterval(next, interval);
        }

        // Initialize the first background.
        layerA.style.backgroundImage =
            background(images[0]);

        layerA.classList.add("is-active");
        layerB.classList.remove("is-active");

        motionPreference.addEventListener("change", start);

        document.addEventListener(
            "visibilitychange",
            start
        );

        start();

        return function destroy() {
            stop();

            motionPreference.removeEventListener(
                "change",
                start
            );

            document.removeEventListener(
                "visibilitychange",
                start
            );
        };
    }

    NovaPS.slideshow = { create };
})();