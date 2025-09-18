
import React, { useEffect, useRef } from 'react';

const CometEffect = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    
    // Set canvas to full window size
    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    // Stars
    let stars = [];
    const initStars = () => {
      stars = [];
      const numberOfStars = Math.floor(canvas.width * canvas.height / 1000);
      
      for (let i = 0; i < numberOfStars; i++) {
        stars.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          radius: Math.random() * 1.5,
          opacity: Math.random() * 0.8 + 0.2,
          speed: Math.random() * 0.5 + 0.1
        });
      }
    };
    
    // Comets
    let comets = [];
    const createComet = () => {
      const startX = Math.random() * canvas.width;
      const startY = -20;
      const endX = startX + (Math.random() * 300 - 150);
      const endY = canvas.height + 20;
      
      comets.push({
        x: startX,
        y: startY,
        targetX: endX,
        targetY: endY,
        step: 0,
        speed: Math.random() * 0.01 + 0.005,
        tailLength: Math.random() * 50 + 100,
        color: Math.random() > 0.7 ? '#FF6400' : 'white',
        width: Math.random() * 3 + 1
      });
    };
    
    // Animation loop
    initStars();
    
    // Create a comet every 5 seconds
    const cometInterval = setInterval(createComet, 5000);
    // Create initial comet
    createComet();
    
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Draw stars
      stars.forEach(star => {
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${star.opacity})`;
        ctx.fill();
        
        // Move star down slowly
        star.y += star.speed;
        
        // Reset if star goes off bottom
        if (star.y > canvas.height) {
          star.y = 0;
          star.x = Math.random() * canvas.width;
        }
      });
      
      // Draw comets
      comets.forEach((comet, index) => {
        comet.step += comet.speed;
        
        // Cubic easing for natural movement
        const t = comet.step;
        const easedT = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        
        const currentX = comet.x + (comet.targetX - comet.x) * easedT;
        const currentY = comet.y + (comet.targetY - comet.y) * easedT;
        
        // Create gradient for tail
        const gradient = ctx.createLinearGradient(
          currentX, currentY,
          currentX - (comet.targetX - comet.x) * 0.1,
          currentY - (comet.targetY - comet.y) * 0.1
        );
        
        gradient.addColorStop(0, `${comet.color}`);
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        
        ctx.beginPath();
        ctx.moveTo(currentX, currentY);
        
        // Calculate tail end points
        const angleRad = Math.atan2(comet.targetY - comet.y, comet.targetX - comet.x);
        const tailX = currentX - Math.cos(angleRad) * comet.tailLength * (1 - easedT);
        const tailY = currentY - Math.sin(angleRad) * comet.tailLength * (1 - easedT);
        
        ctx.lineTo(tailX, tailY);
        ctx.strokeStyle = gradient;
        ctx.lineWidth = comet.width;
        ctx.lineCap = 'round';
        ctx.stroke();
        
        // Remove comet if it's completed
        if (comet.step >= 1) {
          comets.splice(index, 1);
        }
      });
      
      requestAnimationFrame(animate);
    };
    
    const animationId = requestAnimationFrame(animate);
    
    // Cleanup
    return () => {
      window.removeEventListener('resize', resizeCanvas);
      clearInterval(cometInterval);
      cancelAnimationFrame(animationId);
    };
  }, []);
  
  return (
    <canvas 
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: 0,
        pointerEvents: 'none'
      }}
    />
  );
};

export default CometEffect;
