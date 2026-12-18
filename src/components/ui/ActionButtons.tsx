import { Check, Copy, Download } from 'lucide-react'
import { Button } from './Button'
import { useCopy } from '@/hooks/useCopy'
import { downloadText } from '@/utils/download'

interface CopyButtonProps {
  /** The text placed on the clipboard. */
  value: string
  label?: string
  className?: string
  variant?: 'default' | 'primary' | 'secondary' | 'dark' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
}

export function CopyButton({
  value,
  label = 'Copy',
  className,
  variant = 'default',
  size = 'md',
  disabled,
}: CopyButtonProps) {
  const { copied, copy } = useCopy()
  const isEmpty = !value

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      disabled={disabled || isEmpty}
      onClick={() => void copy(value)}
      icon={copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
      aria-live="polite"
    >
      {copied ? 'Copied!' : label}
    </Button>
  )
}

interface DownloadButtonProps {
  /** The text written to the downloaded file. */
  value: string
  filename: string
  mime?: string
  label?: string
  className?: string
  variant?: 'default' | 'primary' | 'secondary' | 'dark' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
}

export function DownloadButton({
  value,
  filename,
  mime = 'text/plain;charset=utf-8',
  label = 'Download',
  className,
  variant = 'default',
  size = 'md',
  disabled,
}: DownloadButtonProps) {
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      disabled={disabled || !value}
      onClick={() => downloadText(value, filename, mime)}
      icon={<Download className="h-4 w-4" aria-hidden />}
    >
      {label}
    </Button>
  )
}
