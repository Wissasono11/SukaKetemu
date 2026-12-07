import React from 'react'

interface StepItem {
  number: number
  title: string
}

interface LaporStepperProps {
  steps: StepItem[]
  currentStep: number
}

export const LaporStepper: React.FC<LaporStepperProps> = ({ steps, currentStep }) => {
  const progressPercent = currentStep === 1 ? '16%' : currentStep === 2 ? '50%' : '100%'

  return (
    <div className="p-3 lg:p-4 rounded-2xl bg-white border border-slate-200/80 shadow-[0_2px_8px_rgba(20,38,27,0.03)]">
      {/* Mobile/Tablet: Horizontal Stepper */}
      <div className="flex lg:hidden items-center justify-between relative px-4">
        <div className="absolute left-9 right-9 top-3.5 h-0.5 bg-slate-100 -z-0" />
        <div
          className="absolute left-9 top-3.5 h-0.5 bg-[#155E38] -z-0 transition-all duration-300"
          style={{ width: `calc(${progressPercent} - 36px)` }}
        />
        {steps.map((s) => {
          const isActive = currentStep === s.number
          const isDone = currentStep > s.number
          return (
            <div key={s.number} className="flex flex-col items-center relative z-10">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  isActive
                    ? 'bg-[#155E38] text-white ring-2 ring-[#E4F1E8] shadow-sm'
                    : isDone
                    ? 'bg-[#0F4A2C] text-white'
                    : 'bg-slate-100 text-[#44574B]'
                }`}
              >
                {isDone ? '✓' : s.number}
              </div>
              <span
                className={`text-xs font-bold mt-1 ${
                  isActive ? 'text-[#155E38]' : 'text-[#44574B]'
                }`}
              >
                {s.title}
              </span>
            </div>
          )
        })}
      </div>

      {/* Desktop (lg+): Vertical Stepper */}
      <ol className="hidden lg:flex flex-col gap-3 text-left" aria-label="Tahapan Pelaporan">
        {steps.map((s, idx) => {
          const isActive = currentStep === s.number
          const isDone = currentStep > s.number
          return (
            <li
              key={s.number}
              aria-current={isActive ? 'step' : undefined}
              className={`flex items-center gap-3 p-2 rounded-xl transition-colors ${
                isActive ? 'bg-[#E4F1E8]/60' : ''
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-all ${
                  isActive
                    ? 'bg-[#155E38] text-white ring-2 ring-[#E4F1E8]'
                    : isDone
                    ? 'bg-[#0F4A2C] text-white'
                    : 'bg-slate-100 text-[#44574B]'
                }`}
              >
                {isDone ? '✓' : s.number}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs text-[#44574B] font-medium leading-none">
                  Langkah {idx + 1} dari {steps.length}
                </span>
                <span
                  className={`text-xs font-bold mt-1 ${
                    isActive ? 'text-[#0F4A2C]' : 'text-[#14261B]'
                  }`}
                >
                  {s.title}
                </span>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
