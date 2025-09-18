
import React from 'react';
import { motion } from 'framer-motion';

const Header: React.FC = () => {
  return (
    <motion.header 
      className="w-full flex justify-center items-center py-6"
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="flex items-center gap-3">
        <motion.div 
          className="w-10 h-10 rounded-full bg-comet comet-glow flex items-center justify-center"
          animate={{ rotate: 360 }}
          transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
        >
          <div className="w-8 h-8 rounded-full bg-space flex items-center justify-center">
            <div className="w-6 h-6 rounded-full bg-comet opacity-80" />
          </div>
        </motion.div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Comet<span className="text-comet text-glow">BOT</span>
          </h1>
        </div>
      </div>
    </motion.header>
  );
};

export default Header;
