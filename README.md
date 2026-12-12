# The Jimi Hendrix Interactive Experience
<p align="center">
  <img src="docs/img/banner.png" alt="Example of a conversation" width="800">
</p>

[![CI](https://github.com/futurafree1x/chatbot-bu/actions/workflows/ci.yml/badge.svg)](https://github.com/futurafree1x/chatbot-bu/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-26-339933?logo=nodedotjs&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-blue)

An interactive web chat with a simulated Jimi Hendrix. Every reply comes from dialogue data and a
keyword-matching engine written by our group.

 Built in React, Express and TypeScript for the Software Engineering unit at Bournemouth University.

## Features
- Ask questions in your own words, with follow-ups like "tell me more"
- A Talk Tour poster that tracks the topics you've explored
- Suggested questions, Spotify players, pictures and GIFs
- Responsive, accessible, with light and dark themes

## Get started

### Prerequisites
Node.js 26 and npm

### Install and run
```bash
npm install
npm run dev
```
Then open the `Local:` address it prints (usually http://localhost:5173).
The server runs on http://localhost:3001.

## Tests
```bash
npm test           # unit and API tests
npm run test:e2e   # end-to-end and accessibility tests
```
## Project structure
```
client/   React frontend
server/   Express API, matching engine and dialogue data
shared/   Schemas and types used by both
docs/     Requirements and API contract
```


