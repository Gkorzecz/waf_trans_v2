import { useEffect, useLayoutEffect, useState, useRef } from 'react';
import ChatItem from './ChatItem';
import { getMessages } from '@/apiCalls/messageApi';
import { searchMessagesByRoom } from '@/apiCalls/messageApi';
import { useChatStore } from '@/stores/useChatStore';
import TypingMessage from './TypingMessage';
import { notify } from '@/utils/notify';
export const ChatList = ({ isSearching, searchValue, setChatSearchValue }) => {
  const chat = useChatStore.use.chat();
  const setMessages = useChatStore.use.setMessages();
  const chatActive = useChatStore.use.chatActive();
  const [isWaiting, setIsWaiting] = useState(false);
  const observerTarget = useRef(null);
  const messagesEndRef = useRef(null);
  const containerRef = useRef(null);

  // Auto-scroll tracking
  const lastMessageIdRef = useRef(null);
  const isInitialLoadRef = useRef(true);

  // Scroll position preservation when prepending older messages
  const prevScrollHeightRef = useRef(0);
  const isPrependingRef = useRef(false);

  // ── Load normal messages (triggered by room change or exit from search) ──
  useEffect(() => {
    if (!chatActive?.id || isSearching) return;
    const load = async () => {
      try {
        isInitialLoadRef.current = true;
        const res = await getMessages(chatActive.id, null);
        setMessages({
          ...res.data,
          messages: [...res.data.messages].reverse(),
        });
      } catch (error) {
        notify.error('Failed to load messages');
      }
    };
    load();
  }, [chatActive?.id, isSearching]);

  // ── Load search results ──
  useEffect(() => {
    if (!isSearching || !chatActive?.id) return;
    const search = async () => {
      try {
        const res = await searchMessagesByRoom(
          chatActive.id,
          searchValue,
          null,
        );
        setMessages(res.data);
        if (containerRef.current) {
          containerRef.current.scrollTop = 0; // Scroll to top of search results
        }
      } catch (error) {
        notify.error('Failed to search messages');
      }
    };
    search();
  }, [isSearching, searchValue, chatActive?.id]);

  // ── Reset scroll refs on room change ──
  useEffect(() => {
    if (isSearching) setChatSearchValue('');
    lastMessageIdRef.current = null;
    isInitialLoadRef.current = true;
  }, [chatActive?.id]);

  // ── Auto-scroll to bottom in normal mode ──
  // Fires when the last message changes (initial load or new real-time message)
  useEffect(() => {
    if (isSearching || !chat?.messages?.length) return;
    const lastMessage = chat.messages[chat.messages.length - 1];
    if (lastMessage?.id !== lastMessageIdRef.current) {
      lastMessageIdRef.current = lastMessage?.id;
      messagesEndRef.current?.scrollIntoView({
        behavior: isInitialLoadRef.current ? 'instant' : 'smooth',
      });
      isInitialLoadRef.current = false;
    }
  }, [chat?.messages, isSearching]);

  // ── Preserve scroll position after prepending older messages ──
  useLayoutEffect(() => {
    if (isPrependingRef.current && containerRef.current) {
      const newScrollHeight = containerRef.current.scrollHeight;
      containerRef.current.scrollTop =
        newScrollHeight - prevScrollHeightRef.current;
      isPrependingRef.current = false;
    }
  }, [chat?.messages]);

  // ── Intersection observer for pagination ──
  useEffect(() => {
    const observer = new IntersectionObserver(
      async (entries) => {
        if (!entries[0].isIntersecting || !chat?.hasMore || isWaiting) return;

        setIsWaiting(true);
        try {
          if (isSearching) {
            // Search mode → append more results at the bottom (descending)
            const res = await searchMessagesByRoom(
              chatActive.id,
              searchValue,
              chat?.nextCursor,
            );
            setMessages({
              ...res.data,
              messages: [...(chat?.messages || []), ...res.data.messages],
            });
          } else {
            // Normal mode → prepend older messages at the top (ascending)
            if (containerRef.current) {
              prevScrollHeightRef.current = containerRef.current.scrollHeight;
              isPrependingRef.current = true;
            }
            const res = await getMessages(chatActive.id, chat?.nextCursor);
            setMessages({
              ...res.data,
              messages: [
                ...res.data.messages.reverse(),
                ...(chat?.messages || []),
              ],
            });
          }
        } catch (error) {
          notify.error('Failed to fetch more messages');
          isPrependingRef.current = false;
        } finally {
          setIsWaiting(false);
        }
      },
      { threshold: 1 },
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }
    return () => {
      if (observerTarget.current) {
        observer.unobserve(observerTarget.current);
      }
    };
  }, [
    chat?.hasMore,
    chat?.nextCursor,
    chat?.messages,
    isWaiting,
    isSearching,
    searchValue,
    chatActive?.id,
  ]);

  return (
    <div
      ref={containerRef}
      className="p-4 flex flex-col gap-2 overflow-y-auto custom-scrollbar h-full md:px-14 lg:pb-0"
    >
      {/* Normal mode: loader + observer at the TOP (load older messages on scroll up) */}
      {!isSearching && (
        <>
          {isWaiting && (
            <div className="w-full flex justify-center">
              <span className="loading loading-spinner loading-sm text-primary text-center"></span>
            </div>
          )}
          <div ref={observerTarget} />
        </>
      )}

      {chat?.messages?.map((message) => (
        <ChatItem key={message?.id} chat={message} />
      ))}

      <TypingMessage />

      {/* Scroll anchor — auto-scroll to bottom targets this */}
      <div ref={messagesEndRef} />

      {/* Search mode: observer + loader at the BOTTOM (load more results on scroll down) */}
      {isSearching && (
        <>
          <div ref={observerTarget} className="h-1 shrink-0" />
          {isWaiting && (
            <div className="w-full flex justify-center">
              <span className="loading loading-spinner loading-sm text-primary text-center"></span>
            </div>
          )}
        </>
      )}
    </div>
  );
};
