import { useCallback, useEffect, useRef, useState } from "react";

export interface SpeechRecognitionState {
  transcript: string;
  isListening: boolean;
  supportsSpeech: boolean;
  startListening: () => void;
  stopListening: () => void;
  resetTranscript: () => void;
}

const getSpeechRecognition = (): any => {
  if (typeof window === "undefined") {
    return null;
  }
  const speechWindow = window as typeof window & {
    webkitSpeechRecognition?: any;
    SpeechRecognition?: any;
  };
  return speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition || null;
};

export const useSpeechRecognition = (): SpeechRecognitionState => {
  const SpeechRecognition = getSpeechRecognition();
  const recognitionRef = useRef<any>(null);
  const [transcript, setTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);

  useEffect(() => {
    if (!SpeechRecognition) {
      return;
    }

  const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event: any) => {
      const lastResult = event.results[event.results.length - 1];
      const transcriptText = Array.from(event.results as any[])
        .map((result: any) => result[0]?.transcript ?? "")
        .join(" ");
      if (lastResult?.isFinal) {
        setTranscript(transcriptText);
        setIsListening(false);
      }
    };

    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;

    return () => {
      recognition.stop();
      recognitionRef.current = null;
    };
  }, [SpeechRecognition]);

  const startListening = useCallback(() => {
    if (recognitionRef.current && !isListening) {
      recognitionRef.current.start();
      setIsListening(true);
    }
  }, [isListening]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  }, [isListening]);

  const resetTranscript = useCallback(() => setTranscript(""), []);

  return {
    transcript,
    isListening,
    supportsSpeech: Boolean(SpeechRecognition),
    startListening,
    stopListening,
    resetTranscript,
  };
};
