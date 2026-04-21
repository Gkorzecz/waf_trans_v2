import { useEffect, useRef } from 'react';

const usePaginationHooks = ({ data, filter, getNewData, setIsWaiting }) => {
  const observerTarget = useRef(null);
  useEffect(() => {
    const observer = new IntersectionObserver(
      async ([entry]) => {
        if (entry.isIntersecting && data?.hasMore) {
          setIsWaiting(true);
          await getNewData();
          setIsWaiting(false);
        }
      },
      { threshold: 1 },
    );
    if (observerTarget.current) observer.observe(observerTarget.current);
    return () => observer.disconnect();
  }, [observerTarget, data?.hasMore, filter]);
  return { observerTarget };
};

export default usePaginationHooks;
