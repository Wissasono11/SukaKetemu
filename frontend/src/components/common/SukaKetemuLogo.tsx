import React from 'react'

interface SukaKetemuLogoProps {
  className?: string
  decorative?: boolean
}

export const SukaKetemuLogo: React.FC<SukaKetemuLogoProps> = ({
  className = 'w-10 h-8',
  decorative = true,
}) => {
  return (
    <img
      src={`${import.meta.env.BASE_URL}sukaketemu.svg`}
      alt={decorative ? '' : 'Logo SukaKetemu'}
      aria-hidden={decorative ? true : undefined}
      width={94}
      height={70}
      decoding="async"
      className={`object-contain shrink-0 select-none ${className}`}
    />
  )
}
