import ChatContainer from '@/components/Chat/ChatContainer'
import { ErrorBoundary } from '@/components/ErrorBoundary'

export default function Home() {
  return (
    <main className="h-screen w-screen">
      <ErrorBoundary>
        <ChatContainer />
      </ErrorBoundary>
    </main>
  )
}

