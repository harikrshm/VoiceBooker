'use client'

import { cn } from '@/lib/utils'

export default function TypingIndicator() {
  return (
    <div className="flex justify-start mb-4 gap-3">
      <div className="bg-muted rounded-lg px-4 py-2">
        <div className="flex space-x-1">
          <div
            className={cn(
              'w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce'
            )}
            style={{ animationDelay: '0ms' }}
          />
          <div
            className={cn(
              'w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce'
            )}
            style={{ animationDelay: '150ms' }}
          />
          <div
            className={cn(
              'w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce'
            )}
            style={{ animationDelay: '300ms' }}
          />
        </div>
      </div>
    </div>
  )
}

