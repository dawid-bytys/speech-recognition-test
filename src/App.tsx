import { useEffect, useMemo, useRef, useState } from "react";
import type { PropsWithChildren } from "react";
import "./App.css";

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  readonly error: string;
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onstart: (() => void) | null;
  start(): void;
  stop(): void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognition;
}

interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

interface AppProps {
  children?: PropsWithChildren["children"];
}

function App({ children }: AppProps) {
  const [recognitionConstructor] = useState(() =>
    getSpeechRecognitionConstructor(),
  );
  const shouldListenRef = useRef(true);
  const [finalTranscript, setFinalTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [status, setStatus] = useState(() =>
    recognitionConstructor ? "Uruchamiam nasluch..." : "Brak wsparcia",
  );
  const [error, setError] = useState(() =>
    recognitionConstructor
      ? ""
      : "Ta przegladarka nie wspiera Speech Recognition API.",
  );

  const transcript = useMemo(
    () => [finalTranscript, interimTranscript].filter(Boolean).join(" "),
    [finalTranscript, interimTranscript],
  );

  useEffect(() => {
    if (!recognitionConstructor) {
      return;
    }

    const recognition = new recognitionConstructor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "pl-PL";
    shouldListenRef.current = true;

    recognition.onresult = (event) => {
      let finalText = "";
      let interimText = "";

      for (
        let index = event.resultIndex;
        index < event.results.length;
        index += 1
      ) {
        const result = event.results[index];
        const transcriptPart = result[0].transcript.trim();

        if (result.isFinal) {
          finalText = `${finalText} ${transcriptPart}`.trim();
        } else {
          interimText = `${interimText} ${transcriptPart}`.trim();
        }
      }

      if (finalText) {
        setFinalTranscript((currentTranscript) =>
          `${currentTranscript} ${finalText}`.trim(),
        );
      }

      setInterimTranscript(interimText);
      setStatus("Slucham...");
      setError("");
    };

    recognition.onstart = () => {
      setStatus("Slucham...");
    };

    recognition.onerror = (event) => {
      if (isBlockingSpeechRecognitionError(event.error)) {
        shouldListenRef.current = false;
      }

      setStatus("Problem z nasluchem");
      setError(getSpeechRecognitionErrorMessage(event.error));
    };

    recognition.onend = () => {
      if (!shouldListenRef.current) {
        return;
      }

      try {
        recognition.start();
      } catch {
        setStatus("Czekam na mikrofon");
      }
    };

    try {
      recognition.start();
    } catch {
      queueMicrotask(() => {
        setStatus("Czekam na mikrofon");
      });
    }

    return () => {
      shouldListenRef.current = false;
      recognition.onend = null;
      recognition.onerror = null;
      recognition.onresult = null;
      recognition.onstart = null;
      recognition.stop();
    };
  }, [recognitionConstructor]);

  return (
    <main className="speech-page">
      <section className="speech-panel" aria-live="polite">
        <div className="status-row">
          <span className="status-dot" aria-hidden="true" />
          <p>{status}</p>
        </div>

        <div>
          <h1>Transcript glosu</h1>
          <p className="subtitle">
            Strona startuje nasluch od razu po zaladowaniu.
          </p>
        </div>

        <div className="transcript-box">
          {transcript || (
            <span className="placeholder">
              Zacznij mowic. Tekst pojawi sie tutaj automatycznie.
            </span>
          )}
        </div>

        {error && <p className="error-message">{error}</p>}
        {children}
      </section>
    </main>
  );
}

function getSpeechRecognitionErrorMessage(error: string) {
  if (error === "not-allowed" || error === "service-not-allowed") {
    return "Przegladarka zablokowala dostep do mikrofonu. Zezwol na mikrofon i odswiez strone.";
  }

  if (error === "no-speech") {
    return "Nie wykryto mowy. Nasluch zostanie wznowiony automatycznie.";
  }

  if (error === "audio-capture") {
    return "Nie wykryto mikrofonu lub system nie udostepnil wejscia audio.";
  }

  return "Wystapil blad Speech Recognition API. Sprobuj odswiezyc strone.";
}

function getSpeechRecognitionConstructor() {
  return (
    (window as SpeechRecognitionWindow).SpeechRecognition ??
    (window as SpeechRecognitionWindow).webkitSpeechRecognition
  );
}

function isBlockingSpeechRecognitionError(error: string) {
  return (
    error === "not-allowed" ||
    error === "service-not-allowed" ||
    error === "audio-capture"
  );
}

export default App;
