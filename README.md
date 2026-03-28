# polapon_bot

Telegram bot that:

- asks the questionnaire step by step on `/start`
- sends the video instruction after the full questionnaire is completed
- accepts `video` and `video_note`
- replies with a confirmation after receiving the video

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create `.env` and set your bot token and Telegram group ID:

```bash
BOT_TOKEN=your_telegram_bot_token_here
GROUP_CHAT_ID=-1001234567890
```

`GROUP_CHAT_ID` should be your target Telegram group or channel ID, usually in the form `-100...`.
Add the bot to that group and give it permission to send messages.

3. Run the bot:

```bash
npm start
```
