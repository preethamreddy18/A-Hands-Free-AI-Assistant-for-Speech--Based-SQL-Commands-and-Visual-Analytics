import { motion, type Variants } from "framer-motion";
import { useEffect, useRef } from "react";
import { Button } from "react-bootstrap";
import { useSpeechRecognition } from "../hooks/useSpeechRecognition";

interface AnimatedMicrophoneProps {
  onTranscriptFinal: (transcript: string) => void;
}

const pulseVariants: Variants = {
  idle: { scale: 1, boxShadow: "0 0 0 rgba(90, 103, 243, 0)" },
  listening: {
    scale: 1.08,
    boxShadow: "0 0 30px rgba(90, 103, 243, 0.5)",
    transition: { duration: 0.6, repeat: Infinity, repeatType: "reverse" },
  },
};

export const AnimatedMicrophone = ({ onTranscriptFinal }: AnimatedMicrophoneProps) => {
  const {
    transcript,
    isListening,
    supportsSpeech,
    startListening,
    stopListening,
    resetTranscript,
  } = useSpeechRecognition();

  const prevListeningRef = useRef(isListening);

  // Only call onTranscriptFinal when user STOPS speaking (transition from listening to not listening)
  useEffect(() => {
    if (prevListeningRef.current && !isListening && transcript) {
      console.log('🎤 Speech ended, transcript:', transcript);
      onTranscriptFinal(transcript);
    }
    prevListeningRef.current = isListening;
  }, [isListening, transcript, onTranscriptFinal]);

  const handleToggle = () => {
    if (!supportsSpeech) {
      return;
    }
    if (isListening) {
      stopListening();
    } else {
      resetTranscript();
      startListening();
    }
  };

  return (
    <motion.div
      animate={isListening ? "listening" : "idle"}
      variants={pulseVariants}
      style={{ display: "inline-block" }}
    >
      <Button
        variant={isListening ? "primary" : "outline-light"}
        onClick={handleToggle}
        disabled={!supportsSpeech}
        className="rounded-circle d-flex align-items-center justify-content-center"
        style={{
          width: "64px",
          height: "64px",
          borderWidth: "2px",
          borderColor: "rgba(154, 168, 255, 0.6)",
          background: isListening
            ? "linear-gradient(135deg, rgba(90, 103, 243, 0.9), rgba(127, 90, 240, 0.9))"
            : "rgba(32, 45, 78, 0.8)",
        }}
      >
        {supportsSpeech ? (
          isListening ? (
            <span style={{ display: "flex", fontSize: "28px" }}>🎤</span>
          ) : (
            <span style={{ display: "flex", fontSize: "28px" }}>🔇</span>
          )
        ) : (
          <span style={{ display: "flex", fontSize: "28px" }}>🔇</span>
        )}
      </Button>
      {!supportsSpeech && (
        <div className="text-danger mt-2" style={{ fontSize: "0.8rem", maxWidth: "240px" }}>
          Microphone not supported in this browser.
        </div>
      )}
    </motion.div>
  );
};
