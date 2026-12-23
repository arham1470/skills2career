import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

export const useSocket = (token) => {
  const socketRef = useRef(null);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!token) return;

    const apiUrl = import.meta.env.VITE_API_URL;
    const socketUrl =
      apiUrl && apiUrl.startsWith("http")
        ? apiUrl.replace(/\/api$/, "").replace(/\/$/, "")
        : import.meta.env.PROD
          ? window.location.origin
          : "http://localhost:5000";

    socketRef.current = io(socketUrl, {
      auth: { token },
      transports: ["websocket", "polling"],
    });

    const socket = socketRef.current;

    socket.on("connect", () => setIsConnected(true));
    socket.on("disconnect", () => setIsConnected(false));
    socket.on("onlineUsers", (users) => setOnlineUsers(users));

    return () => {
      socket.disconnect();
    };
  }, [token]);

  return { socket: socketRef.current, onlineUsers, isConnected };
};