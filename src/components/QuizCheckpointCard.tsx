import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import type { SnapshotQuiz } from '../engine';

interface QuizCheckpointCardProps {
  quiz: SnapshotQuiz;
  selectedOption: string | null;
  onSelectOption: (option: string) => void;
  onContinue: () => void;
}

export function QuizCheckpointCard({
  quiz,
  selectedOption,
  onSelectOption,
  onContinue,
}: QuizCheckpointCardProps) {
  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption === quiz.correctAnswer;

  return (
    <motion.div
      id="quiz-checkpoint-card"
      role="dialog"
      aria-label="408 先猜后看自测题"
      initial={{ opacity: 0, y: -14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.97 }}
      transition={{ duration: 0.2 }}
      className="floating-glass pointer-events-auto absolute top-[88px] left-1/2 z-30 w-[90%] max-w-md -translate-x-1/2 rounded-2xl border p-3 shadow-xl"
      style={{
        borderColor: isAnswered
          ? isCorrect
            ? 'var(--accent-completed-border)'
            : 'var(--accent-danger-border)'
          : 'var(--accent-code-line-border)',
      }}
    >
      {/* Header */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold"
            style={{
              backgroundColor: 'var(--accent-code-line-bg)',
              color: 'var(--accent-code-line)',
            }}
          >
            <HelpCircle size={13} />
            <span>408 先猜后看 · 刷题断点</span>
          </span>
        </div>
        {isAnswered && (
          <span
            className="inline-flex items-center gap-1 text-xs font-bold"
            style={{
              color: isCorrect ? 'var(--accent-completed)' : 'var(--accent-danger)',
            }}
          >
            {isCorrect ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
            <span>{isCorrect ? '判断正确！' : `答错了，正确答案：${quiz.correctAnswer}`}</span>
          </span>
        )}
      </div>

      {/* Prompt */}
      <p
        className="mb-2.5 text-xs font-semibold leading-relaxed sm:text-[13px]"
        style={{ color: 'var(--text-primary)' }}
      >
        {quiz.prompt}
      </p>

      {/* Options Grid (all >= 44px touch targets) */}
      <div className="grid grid-cols-2 gap-2">
        {quiz.options.map((opt) => {
          const isThisSelected = selectedOption === opt;
          const isThisCorrect = opt === quiz.correctAnswer;

          let bg = 'var(--bg-surface)';
          let border = 'var(--border-subtle)';
          let color = 'var(--text-primary)';

          if (isAnswered) {
            if (isThisCorrect) {
              bg = 'var(--accent-completed-bg)';
              border = 'var(--accent-completed-border)';
              color = 'var(--accent-completed)';
            } else if (isThisSelected) {
              bg = 'var(--accent-danger-bg)';
              border = 'var(--accent-danger-border)';
              color = 'var(--accent-danger)';
            }
          }

          return (
            <button
              key={opt}
              type="button"
              disabled={isAnswered}
              onClick={() => onSelectOption(opt)}
              className="font-mono-code flex min-h-[44px] items-center justify-center rounded-xl border px-3 text-xs font-bold transition-all cursor-pointer disabled:cursor-default"
              style={{
                backgroundColor: bg,
                borderColor: border,
                color,
              }}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {/* Explanation & Continue */}
      {isAnswered && (
        <div
          className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <p className="min-w-0 flex-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {quiz.explanation}
          </p>
          <button
            id="btn-quiz-continue"
            type="button"
            onClick={onContinue}
            className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg px-3 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-pointer)',
              color: 'var(--text-on-accent)',
            }}
          >
            <span>继续动画</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}
    </motion.div>
  );
}
