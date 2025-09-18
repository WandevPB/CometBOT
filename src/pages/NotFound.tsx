
import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import SpaceBackground from "@/components/SpaceBackground";
import CometEffect from "@/components/CometEffect";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
      <SpaceBackground />
      <CometEffect />
      
      <motion.div 
        className="text-center glass-card p-10 rounded-xl comet-border max-w-md"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
      >
        <motion.div
          initial={{ y: -20 }}
          animate={{ y: 0 }}
          transition={{ 
            duration: 2,
            repeat: Infinity,
            repeatType: "reverse",
            ease: "easeInOut" 
          }}
        >
          <h1 className="text-8xl font-bold mb-4 text-comet text-glow">404</h1>
        </motion.div>
        <p className="text-xl text-gray-300 mb-8">Oops! Página não encontrada</p>
        <Button
          asChild 
          className="bg-comet hover:bg-comet-light text-white neo-button"
        >
          <a href="/">Voltar para Home</a>
        </Button>
      </motion.div>
    </div>
  );
};

export default NotFound;
