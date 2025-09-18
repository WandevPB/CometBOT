
import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import Header from '@/components/Header';
import EntradaForm from '@/components/EntradaForm';
import Footer from '@/components/Footer';
import SpaceBackground from '@/components/SpaceBackground';

const Index = () => {
  useEffect(() => {
    document.title = "CometBOT - Automação para Revan";
  }, []);

  return (
    <div className="flex flex-col min-h-screen h-screen relative overflow-hidden">
      <SpaceBackground />
      
      <Header />
      
      <main className="flex-grow flex flex-col items-center justify-center px-4 py-0 overflow-hidden">
        <motion.div
          className="w-full flex justify-center items-center"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <EntradaForm />
        </motion.div>
      </main>
      
      <Footer />
    </div>
  );
};

export default Index;
