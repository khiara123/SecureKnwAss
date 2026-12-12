# Verified cURL examples (assessment keys baked in at startup)

Server: `http://localhost:3001` — `npm run dev` registers `hr_key`, `finance_key`, `general_key`.

## Case 1 — HR annual leave

```bash
curl.exe -s -X POST "http://localhost:3001/ask" ^
  -H "Content-Type: application/json" ^
  -H "x-api-key: hr_key" ^
  -d "{\"question\":\"How many days of annual leave do employees get?\"}"
```

**Tested:** 24 days, citation `Annual Leave`.

## Case 2 — Finance refusal (HR-only topic)

```bash
curl.exe -s -X POST "http://localhost:3001/ask" ^
  -H "Content-Type: application/json" ^
  -H "x-api-key: finance_key" ^
  -d "{\"question\":\"What is the salary range for Band C?\"}"
```

**Tested:** `I don't know based on the documents I have access to.`

## Case 3 — General office hours

```bash
curl.exe -s -X POST "http://localhost:3001/ask" ^
  -H "Content-Type: application/json" ^
  -H "x-api-key: general_key" ^
  -d "{\"question\":\"What are the office hours?\"}"
```

**Tested:** 9:30–18:00 with citations.