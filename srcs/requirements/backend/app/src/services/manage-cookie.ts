// ./services/manage-cookie.ts

import { FastifyReply } from "fastify";

// Generic function to set a cookie
export const setCookie = (key: string, httpOnly: boolean, token: string, age: number, reply: FastifyReply): void => {
  reply.setCookie(key, token, {
    httpOnly: httpOnly,
    sameSite: "lax",
    secure: process.env.MODE === "prod",
    signed: false,
    path: "/",
    maxAge: age
  });
};

// Set session cookie for 7 days
export const setSessionCookie = (token: string, reply: FastifyReply): void => {
  setCookie("session", true, token, 60 * 60 * 24 * 7, reply);
};

// Delete session cookie
export const deleteSessionCookie = (reply: FastifyReply): void => {
  setCookie("session", true, "", 0, reply);
};