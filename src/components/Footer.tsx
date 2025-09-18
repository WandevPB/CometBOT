
import React from 'react';
import { motion } from 'framer-motion';

const Footer: React.FC = () => {
  return (
    <motion.footer 
      className="w-full text-center py-6 text-gray-400 text-sm mt-auto"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.5 }}
    >
      <p>
        Comet BOT by Wanderson Davyd - Todos os direitos reservados © 2025
      </p>
    </motion.footer>
  );
};

export default Footer;
