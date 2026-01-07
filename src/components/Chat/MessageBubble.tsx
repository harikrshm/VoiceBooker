'use client'

import { format } from 'date-fns'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export interface Message {
  id: string
  text: string
  sender: 'user' | 'agent'
  timestamp: Date
  bookingCode?: string
}

interface MessageBubbleProps {
  message: Message
}

export default function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.sender === 'user'
  const formattedTime = format(message.timestamp, 'HH:mm')

  // Highlight booking codes in agent messages (format: XX-YYYY)
  const highlightBookingCode = (text: string): React.ReactNode => {
    const bookingCodeRegex = /\b([A-Z]{2}-\d{4})\b/g
    const parts: React.ReactNode[] = []
    let lastIndex = 0
    let match

    while ((match = bookingCodeRegex.exec(text)) !== null) {
      // Add text before match
      if (match.index > lastIndex) {
        parts.push(text.substring(lastIndex, match.index))
      }
      // Add highlighted booking code as Badge
      parts.push(
        <Badge
          key={match.index}
          variant="secondary"
          className="mx-1 font-mono font-semibold"
        >
          {match[1]}
        </Badge>
      )
      lastIndex = match.index + match[0].length
    }

    // Add remaining text
    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex))
    }

    return parts.length > 0 ? <>{parts}</> : text
  }

  return (
    <div
      className={cn(
        'flex w-full mb-4 gap-3',
        isUser ? 'flex-row-reverse' : 'flex-row'
      )}
    >
      <Avatar className="h-8 w-8 shrink-0">
        <AvatarFallback
          className={cn(
            isUser
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground'
          )}
        >
          {isUser ? 'U' : 'A'}
        </AvatarFallback>
      </Avatar>
      <div
        className={cn(
          'flex flex-col gap-1 max-w-[80%]',
          isUser ? 'items-end' : 'items-start'
        )}
      >
        <div
          className={cn(
            'rounded-lg px-4 py-2 text-sm whitespace-pre-wrap break-words',
            isUser
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground'
          )}
        >
          {isUser ? (
            message.text
          ) : (
            <span className="text-foreground">
              {highlightBookingCode(message.text)}
            </span>
          )}
        </div>
        <span className="text-xs text-muted-foreground px-1">
          {formattedTime}
        </span>
      </div>
    </div>
  )
}

