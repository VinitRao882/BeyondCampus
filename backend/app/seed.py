"""Seed task brief, viva questions, and synthetic demo candidates matching frontend mockData."""

TASK_BRIEF = {
    "id": "task-fastapi-001",
    "role": {
        "en": "Python Backend Developer Intern",
        "hi": "पायथन बैकएंड डेवलपर इंटर्न",
    },
    "title": {
        "en": "Debug a Broken FastAPI Endpoint",
        "hi": "खराब FastAPI एंडपॉइंट को डीबग करें",
    },
    "durationMinutes": 25,
    "difficulty": {
        "en": "Day-One Practical",
        "hi": "डे-वन प्रैक्टिकल",
    },
    "stack": ["Python 3.11", "Python", "FastAPI", "Backend", "REST APIs"],
    "recruiterInfo": {
        "companyName": "NexaGrid Payments",
        "recruiterName": "Rohan Kulkarni",
        "recruiterTitle": "Backend Engineering Lead",
        "industry": "FinTech & Billing Infrastructure",
        "city": "Pune, India",
        "companySize": "50–200 employees",
        "website": "https://nexagrid.example.dev",
        "aboutCompany": "Builds high-reliability invoicing and GST settlement APIs for SMBs across India.",
    },
    "summary": {
        "en": "The invoice summary endpoint crashes with a 500 error on missing users and miscalculates averages when a user has zero paid invoices. Fix the endpoint so all 5 hidden unit tests pass.",
        "hi": "इनवॉइस सारांश एंडपॉइंट किसी अनुपस्थित यूज़र पर 500 एरर देता है और जब किसी यूज़र के शून्य भुगतान किए गए इनवॉइस हों तो औसत की गलत गणना करता है। इसे ठीक करें ताकि सभी 5 छिपे हुए यूनिट टेस्ट पास हो सकें।",
    },
    "requirements": {
        "en": [
            'Return HTTP 404 with a clear JSON detail message when user_id is not found in USERS_DB.',
            'Handle users with zero paid invoices without throwing ZeroDivisionError (average should be 0.0).',
            'Exclude invoices whose status is not "paid" from both total_paid and average_invoice.',
            'Keep the response schema keys exact: user_id, paid_count, total_paid, average_invoice.',
        ],
        "hi": [
            'जब user_id USERS_DB में न मिले, तो स्पष्ट JSON detail संदेश के साथ HTTP 404 लौटाएँ।',
            'शून्य भुगतान किए गए इनवॉइस वाले यूज़र के लिए ZeroDivisionError से बचें (average 0.0 होना चाहिए)।',
            'total_paid और average_invoice दोनों में केवल "paid" स्टेटस वाले इनवॉइस शामिल करें।',
            'रिस्पॉन्स स्कीमा के की (keys) बिल्कुल समान रखें: user_id, paid_count, total_paid, average_invoice।',
        ],
    },
    "hiddenTestsPreview": {
        "en": [
            "Valid user with mixed paid/pending invoices",
            "Unknown user_id returns 404 (not 500)",
            "User with empty invoice list returns 0.0 average",
            "User with only refunded/pending invoices",
            "Rounding precision & response schema check",
        ],
        "hi": [
            "पेड/पेंडिंग इनवॉइस वाले मान्य यूज़र की जांच",
            "अज्ञात user_id पर 404 (500 नहीं) लौटता है",
            "खाली इनवॉइस सूची वाले यूज़र का औसत 0.0",
            "केवल रिफंडेड/पेंडिंग इनवॉइस वाला यूज़र",
            "राउंडिंग और रिस्पॉन्स स्कीमा की जांच",
        ],
    },
    "starterCode": '''from fastapi import FastAPI, HTTPException

app = FastAPI()

USERS_DB = {
    "u_101": [
        {"amount": 1200.0, "status": "paid"},
        {"amount": 400.0, "status": "pending"},
        {"amount": 800.0, "status": "paid"},
    ],
    "u_102": [],
    "u_103": [
        {"amount": 500.0, "status": "refunded"},
    ],
}


@app.get("/users/{user_id}/invoice-summary")
def get_invoice_summary(user_id: str):
    # BUG 1: Missing 404 check causes KeyError (HTTP 500)
    invoices = USERS_DB[user_id]

    # BUG 2: Includes pending/refunded invoices in totals
    amounts = [inv["amount"] for inv in invoices]
    total_paid = sum(amounts)

    # BUG 3: Crashes with ZeroDivisionError when there are no paid invoices
    average_invoice = total_paid / len(amounts)

    return {
        "user_id": user_id,
        "paid_count": len(amounts),
        "total_paid": round(total_paid, 2),
        "average_invoice": round(average_invoice, 2),
    }
''',
    "solutionHint": {
        "en": 'Check `if user_id not in USERS_DB: raise HTTPException(status_code=404, detail="User not found")`, filter `inv["status"] == "paid"`, and guard `average_invoice = total_paid / len(paid) if paid else 0.0`.',
        "hi": '`if user_id not in USERS_DB: raise HTTPException(status_code=404, detail="User not found")` जोड़ें, `inv["status"] == "paid"` फ़िल्टर करें, और `average_invoice = total_paid / len(paid) if paid else 0.0` लिखें।',
    },
}

TASK_CATALOG = [
    TASK_BRIEF,
    {
        "id": "task-python-002",
        "role": {"en": "Backend Engineer (APIs)", "hi": "बैकएंड इंजीनियर (APIs)"},
        "title": {"en": "Fix Sliding-Window Rate Limiter", "hi": "स्लाइडिंग-विंडो रेट लिमिटर ठीक करें"},
        "durationMinutes": 25,
        "difficulty": {"en": "Day-One Practical", "hi": "डे-वन प्रैक्टिकल"},
        "stack": ["Python 3.11", "Python", "Algorithms", "Rate Limiting", "Backend"],
        "recruiterInfo": {
            "companyName": "FinPulse Cloud",
            "recruiterName": "Ananya Iyer",
            "recruiterTitle": "Platform Architect",
            "industry": "Developer Infrastructure",
            "city": "Bengaluru, India",
            "companySize": "100–500 employees",
            "website": "https://finpulse.example.dev",
            "aboutCompany": "Low-latency API gateways and distributed traffic control for financial apps.",
        },
        "summary": {
            "en": "The API rate limiter leaks stale timestamps and miscounts requests at exact window boundaries. Fix allow_request(user_id, now_sec) so burst traffic is enforced accurately.",
            "hi": "API रेट लिमिटर पुराने टाइमस्टैम्प नहीं हटाता और विंडो सीमा पर गलत गिनती करता है। allow_request(user_id, now_sec) को ठीक करें।",
        },
        "requirements": {
            "en": [
                "Evict timestamps older than or equal to (now_sec - window_sec).",
                "Allow request and record timestamp when active count < limit.",
                "Isolate buckets per user_id cleanly without sharing state.",
            ],
            "hi": [
                "(now_sec - window_sec) या उससे पुराने टाइमस्टैम्प हटाएँ।",
                "जब सक्रिय गिनती < limit हो तो अनुरोध की अनुमति दें और टाइमस्टैम्प जोड़ें।",
                "प्रत्येक user_id के लिए अलग बकेट बनाए रखें।",
            ],
        },
        "hiddenTestsPreview": {
            "en": ["Burst limit enforcement", "Boundary expiry eviction", "Independent per-user buckets"],
            "hi": ["बर्स्ट सीमा जांच", "विंडो समाप्ति जांच", "अलग यूज़र बकेट"],
        },
        "starterCode": "def allow_request(buckets, user_id, now_sec, limit=5, window_sec=60):\n    return True\n",
        "solutionHint": {
            "en": "Filter timestamps > now_sec - window_sec before checking len(bucket) < limit.",
            "hi": "len(bucket) < limit जांचने से पहले now_sec - window_sec से नए टाइमस्टैम्प रखें।",
        },
    },
    {
        "id": "task-sql-003",
        "role": {"en": "Database & Security Engineer", "hi": "डेटाबेस और सुरक्षा इंजीनियर"},
        "title": {"en": "PII Redaction & Blind Vault Guard", "hi": "PII रिडैक्शन और ब्लाइंड वॉल्ट गार्ड"},
        "durationMinutes": 20,
        "difficulty": {"en": "Security Practical", "hi": "सुरक्षा प्रैक्टिकल"},
        "stack": ["Python 3.11", "Python", "Security", "Regex", "SQL", "Postgres RLS"],
        "recruiterInfo": {
            "companyName": "ShieldVault Labs",
            "recruiterName": "Vikram Deshmukh",
            "recruiterTitle": "Security Engineering Manager",
            "industry": "Data Privacy & Trust Tech",
            "city": "Nashik, India",
            "companySize": "25–100 employees",
            "website": "https://shieldvault.example.dev",
            "aboutCompany": "Automated PII scrubbing, zero-trust storage, and compliance tooling.",
        },
        "summary": {
            "en": "Ensure candidate transcripts never leak emails, phone numbers, or college names before human review.",
            "hi": "सुनिश्चित करें कि मानव समीक्षा से पहले उम्मीदवार के ट्रांसक्रिप्ट में ईमेल, फ़ोन या कॉलेज का नाम न दिखे।",
        },
        "requirements": {
            "en": [
                "Mask email addresses with [REDACTED-EMAIL].",
                "Mask Indian/international phone numbers with [REDACTED-PHONE].",
                "Mask college & university names with [REDACTED-INSTITUTION].",
            ],
            "hi": [
                "ईमेल पते को [REDACTED-EMAIL] से बदलें।",
                "फ़ोन नंबर को [REDACTED-PHONE] से बदलें।",
                "कॉलेज/विश्वविद्यालय नाम को [REDACTED-INSTITUTION] से बदलें।",
            ],
        },
        "hiddenTestsPreview": {
            "en": ["Email masking", "Phone masking", "Institution masking"],
            "hi": ["ईमेल मास्किंग", "फ़ोन मास्किंग", "संस्थान मास्किंग"],
        },
        "starterCode": "def sanitize_transcript(text: str) -> str:\n    return text\n",
        "solutionHint": {
            "en": "Apply ordered regex substitutions for email, phone, and institution patterns.",
            "hi": "ईमेल, फ़ोन और संस्थान पैटर्न के लिए regex प्रतिस्थापन लागू करें।",
        },
    },
]

VIVA_QUESTIONS = [
    {
        "id": "vq-1",
        "prompt": {
            "en": "Why did the original endpoint return HTTP 500 instead of 404 for an unknown user_id, and how does your fix change FastAPI’s response?",
            "hi": "मूल एंडपॉइंट अज्ञात user_id के लिए 404 के बजाय HTTP 500 क्यों दे रहा था, और आपका सुधार FastAPI के रिस्पॉन्स को कैसे बदलता है?",
        },
        "sampleAnswer": {
            "en": "Direct dictionary indexing USERS_DB[user_id] raises an unhandled KeyError which FastAPI turns into a 500 Internal Server Error. Raising HTTPException(status_code=404) explicitly sends a client error with JSON detail.",
            "hi": "सीधे USERS_DB[user_id] एक्सेस करने पर अनहैंडल्ड KeyError आता है जिसे FastAPI 500 एरर में बदल देता है। HTTPException(status_code=404) उठाने से स्पष्ट JSON संदेश के साथ क्लाइंट एरर मिलता है।",
        },
    },
    {
        "id": "vq-2",
        "prompt": {
            "en": 'What happens in your code if a user exists in USERS_DB but only has "refunded" invoices?',
            "hi": 'यदि कोई यूज़र USERS_DB में मौजूद है लेकिन उसके पास केवल "refunded" इनवॉइस हैं, तो आपका कोड क्या करेगा?',
        },
        "sampleAnswer": {
            "en": 'After filtering for status == "paid", the list is empty, so paid_count is 0, total_paid is 0.0, and the ternary guard returns average_invoice as 0.0 instead of raising ZeroDivisionError.',
            "hi": 'status == "paid" फ़िल्टर करने के बाद सूची खाली रहती है, इसलिए paid_count 0, total_paid 0.0 और औसत 0.0 लौटता है बिना ZeroDivisionError दिए।',
        },
    },
]

SEED_CANDIDATES = [
    {
        "id": "BC-101",
        "label": "Candidate A",
        "taskId": "task-fastapi-001",
        "testsPassed": 5,
        "testsTotal": 5,
        "rubricScore": 92,
        "vivaSummary": "Clearly explained KeyError vs. HTTPException(404), filtered non-paid statuses before aggregating, and walked through the zero-division guard edge case.",
        "defenseRating": "Strong defense",
        "evidenceStatus": "verified",
        "telemetry": {
            "keystrokesTotal": 418,
            "pasteBursts": 0,
            "maxPasteLength": 0,
            "tabSwitches": 1,
            "editCadence": [28, 44, 62, 55, 71, 64, 52, 42],
            "flaggedEvents": [],
        },
        "vivaTranscript": [
            {
                "q": "Why did the original endpoint return HTTP 500 instead of 404?",
                "a": "Using USERS_DB[user_id] directly raises an unhandled KeyError when the key is absent, which FastAPI turns into a 500 response. Checking `user_id not in USERS_DB` and raising HTTPException(status_code=404) returns the expected 404.",
            },
            {
                "q": 'What happens if a user only has "refunded" invoices?',
                "a": 'After filtering to status == "paid", paid_amounts is empty, so paid_count is 0 and the ternary guard returns 0.0 instead of dividing by zero.',
            },
        ],
        "reviewerDecision": {
            "status": "verified",
            "note": "Organic edit cadence across 18 minutes. No integrity flags raised.",
            "reviewedAt": "2026-12-27T06:40:00Z",
        },
        "resumeBaseline": "Not shortlisted",
        "blindShortlist": "#1 Shortlisted",
        "blindRank": 1,
        "shortlisted": True,
        "identity": {
            "realName": "Ananya Deshmukh",
            "college": "Unranked State Engineering College, Jalgaon",
            "collegeTier": "Unranked",
            "cgpa": "7.4 / 10",
        },
    },
    {
        "id": "BC-102",
        "label": "Candidate B",
        "taskId": "task-fastapi-001",
        "testsPassed": 2,
        "testsTotal": 5,
        "rubricScore": 44,
        "vivaSummary": "Could not explain why refunded invoices skewed the total or how FastAPI maps unhandled KeyError exceptions to HTTP 500.",
        "defenseRating": "Weak defense",
        "evidenceStatus": "verified",
        "telemetry": {
            "keystrokesTotal": 195,
            "pasteBursts": 1,
            "maxPasteLength": 28,
            "tabSwitches": 2,
            "editCadence": [35, 29, 41, 32, 28, 30],
            "flaggedEvents": [],
        },
        "vivaTranscript": [
            {
                "q": "Why did the original endpoint return HTTP 500 instead of 404?",
                "a": "I think FastAPI needs a try block around the return statement, though I am not sure why KeyError becomes 500.",
            },
            {
                "q": 'What happens if a user only has "refunded" invoices?',
                "a": "It checks if invoices is empty at the top, so refunded items still get added into total_paid.",
            },
        ],
        "reviewerDecision": {
            "status": "verified",
            "note": "No integrity flags, but solution missed 3 of 5 hidden edge-case tests.",
            "reviewedAt": "2026-12-27T06:45:00Z",
        },
        "resumeBaseline": "Shortlisted",
        "blindShortlist": "Not shortlisted",
        "blindRank": 3,
        "shortlisted": False,
        "identity": {
            "realName": "Rohan Malhotra",
            "college": "Well-Known Tier-1 Institute of Technology",
            "collegeTier": "Tier-1",
            "cgpa": "8.9 / 10",
        },
    },
    {
        "id": "BC-103",
        "label": "Candidate C",
        "taskId": "task-fastapi-001",
        "testsPassed": 3,
        "testsTotal": 5,
        "rubricScore": 61,
        "vivaSummary": "Explained the pasted snippet during live defense and adapted the empty-list branch on the spot. Overall rubric score remains below the 75-point shortlist cutoff.",
        "defenseRating": "Cleared after live adaptation",
        "evidenceStatus": "cleared",
        "telemetry": {
            "keystrokesTotal": 274,
            "pasteBursts": 1,
            "maxPasteLength": 180,
            "tabSwitches": 4,
            "editCadence": [19, 14, 88, 36, 47, 39, 31],
            "flaggedEvents": [
                {
                    "id": "ev-c-1",
                    "type": "paste_burst",
                    "chars": 180,
                    "timestamp": "2026-12-27T06:22:14Z",
                    "flagged": True,
                    "reason": "Paste length (180 chars) exceeded 40-char threshold",
                }
            ],
        },
        "vivaTranscript": [
            {
                "q": "Why did the original endpoint return HTTP 500 instead of 404?",
                "a": "At [REDACTED-INSTITUTION] we usually write `.get(user_id)` and check `if invoices is None` then raise HTTPException(404). I pasted my standard FastAPI guard helper and adapted the key check live.",
            },
            {
                "q": 'What happens if a user only has "refunded" invoices?',
                "a": 'I initially guarded `if not invoices`, which missed refunded-only users. During live adaptation I moved the check after filtering `status == "paid"`.',
            },
        ],
        "reviewerDecision": {
            "status": "cleared",
            "note": "C explains and adapts the code live. Reviewer clears the flag; simulated rubric score is below the shortlist cutoff.",
            "reviewedAt": "2026-12-27T06:52:00Z",
        },
        "resumeBaseline": "Not shortlisted",
        "blindShortlist": "Cleared; not shortlisted",
        "blindRank": 2,
        "shortlisted": False,
        "identity": {
            "realName": "Karthik Nair",
            "college": "Regional Institute of Engineering, Coimbatore",
            "collegeTier": "Regional",
            "cgpa": "7.8 / 10",
        },
    },
]
