
import React from 'react';

const CometEffect: React.FC = () => {
  return (
    <div className="fixed inset-0 pointer-events-none -z-5 overflow-hidden">
      <div className="absolute top-0 -right-20 w-40 h-[600px] bg-comet opacity-40 blur-3xl rotate-15 animate-float" />
      <div className="absolute top-1/4 -left-20 w-28 h-[400px] bg-comet-light opacity-20 blur-3xl -rotate-15 animate-float animation-delay-2000" />
      <div className="absolute bottom-1/3 right-1/3 w-20 h-[200px] bg-comet opacity-30 blur-3xl rotate-45 animate-float animation-delay-3000" />
    </div>
  );
};

export default CometEffect;
