import { motion } from 'motion/react';

interface AudioVisualizerProps {
  isListening: boolean;
  isProcessing: boolean;
}

export default function AudioVisualizer({ isListening, isProcessing }: AudioVisualizerProps) {
  // If not listening or processing, show a neutral wave
  const barCount = 12;
  const bars = Array.from({ length: barCount });

  return (
    <div className="flex items-center justify-center gap-1.5 h-12 py-2">
      {bars.map((_, i) => {
        // We can create staggered delays
        const delay = i * 0.08;
        
        return (
          <motion.div
            key={i}
            className={`w-1 rounded-full ${
              isProcessing
                ? 'bg-amber-500'
                : isListening
                ? 'bg-emerald-500'
                : 'bg-slate-300'
            }`}
            animate={
              isProcessing
                ? {
                    height: [12, 32, 12],
                    transition: {
                      repeat: Infinity,
                      duration: 0.6,
                      delay: delay,
                      ease: 'easeInOut',
                    },
                  }
                : isListening
                ? {
                    height: [8, 40, 8],
                    transition: {
                      repeat: Infinity,
                      duration: 0.8,
                      delay: delay,
                      ease: 'easeInOut',
                    },
                  }
                : {
                    height: 12,
                  }
            }
            initial={{ height: 12 }}
          />
        );
      })}
    </div>
  );
}
