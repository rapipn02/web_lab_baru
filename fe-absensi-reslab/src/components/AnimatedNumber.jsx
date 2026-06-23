import React, { useState, useEffect } from 'react';

// Easing function for a smooth slow-down at the end
const easeOutQuad = t => t * (2 - t);

export default function AnimatedNumber({ value, duration = 1500, prefix = "", suffix = "" }) {
    const [count, setCount] = useState(0);

    // If value changes, trigger animation again
    useEffect(() => {
        let startTime = null;
        let animationFrame;
        const targetValue = parseInt(value, 10) || 0;

        // If target is 0, just set to 0 immediately
        if (targetValue === 0) {
            setCount(0);
            return;
        }

        const animate = (timestamp) => {
            if (!startTime) startTime = timestamp;
            const progress = timestamp - startTime;
            const percentage = Math.min(progress / duration, 1);
            
            const easedPercentage = easeOutQuad(percentage);
            
            setCount(Math.floor(easedPercentage * targetValue));

            if (progress < duration) {
                animationFrame = requestAnimationFrame(animate);
            } else {
                setCount(targetValue);
            }
        };

        animationFrame = requestAnimationFrame(animate);

        return () => {
            if (animationFrame) cancelAnimationFrame(animationFrame);
        };
    }, [value, duration]);

    return <span>{prefix}{count}{suffix}</span>;
}
