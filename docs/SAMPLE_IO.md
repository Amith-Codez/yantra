# Sample API Inputs & Outputs

All requests and responses below match the verified FastAPI `/api/*` endpoints.

## 1. Health Check
`GET /api/health`
```json
{"status": "ok", "ai": "template", "version": "0.1.0"}
```

## 2. Assess a Machine
`POST /api/assess`

Request:
```json
{
  "machine": {
    "id": "cnc-lathe-1",
    "name": "CNC Lathe 1",
    "machine_class": "medium_rigid",
    "rated_current_a": 20.0,
    "criticality": {
      "bottleneck": true,
      "has_standby": false,
      "downtime_cost_per_hour": 6500.0
    }
  },
  "readings": [
    {
      "timestamp": "2026-12-03T09:00:00Z",
      "mode": "meter",
      "vibration_rms": 4.3,
      "bearing_temp_c": 86.0,
      "ambient_temp_c": 32.0,
      "current_a": 20.7,
      "hours_since_service": 1590
    },
    {
      "timestamp": "2026-12-05T09:00:00Z",
      "mode": "meter",
      "vibration_rms": 4.8,
      "bearing_temp_c": 90.0,
      "ambient_temp_c": 32.0,
      "current_a": 20.9,
      "hours_since_service": 1620
    },
    {
      "timestamp": "2026-12-07T09:00:00Z",
      "mode": "meter",
      "vibration_rms": 5.2,
      "bearing_temp_c": 94.0,
      "ambient_temp_c": 32.0,
      "current_a": 21.0,
      "hours_since_service": 1650
    }
  ]
}
```

Response (`200 OK`):
```json
{
  "machine_id": "cnc-lathe-1",
  "machine_name": "CNC Lathe 1",
  "zone": "D",
  "confidence": "high",
  "trend": {
    "status": "worsening",
    "slope_per_day": 0.225,
    "days_to_next_zone": null,
    "next_zone": null
  },
  "baseline": {
    "baseline_vibration_rms": 4.8,
    "baseline_temp_rise_c": 58.0,
    "vibration_delta": 0.4,
    "changed_from_baseline": false,
    "temp_above_baseline": false
  },
  "faults": [
    {
      "fault_id": "bearing_failure",
      "evidence": [
        {"field": "zone_rank", "value": 3.0, "threshold": 3.0},
        {"field": "temp_level", "value": "critical", "threshold": "critical"}
      ]
    }
  ],
  "health": 0,
  "verdict": "STOP_NOW",
  "risk": {"likelihood": 1.0, "consequence": 5, "priority": 5.0},
  "hint": null,
  "why": [
    "Vibration zone D (confidence: high).",
    "Rule 'bearing_failure': zone_rank=3 (limit 3), temp_level=critical (limit critical)."
  ]
}
```

## 3. Schedule Weekly Maintenance Plan
`POST /api/plan`

Response (`200 OK`, truncated fleet items):
```json
{
  "immediate": [
    {
      "machine_id": "cnc-lathe-1",
      "machine_name": "CNC Lathe 1",
      "task_id": "replace_bearing",
      "title": {
        "en": "Replace damaged bearing and re-grease housing",
        "hi": "खराब बियरिंग बदलें और हाउसिंग में नया ग्रीस भरें",
        "mr": "खराब झालेले बेअरिंग बदला आणि हाऊसिंगला नवीन ग्रीस लावा"
      },
      "est_hours": 3.0,
      "parts": ["Replacement bearing", "High-temp bearing grease", "Shaft seal"],
      "verdict": "STOP_NOW"
    }
  ],
  "windows": [
    {
      "id": "wed-pm",
      "label": "Wednesday 14:00",
      "start": "2026-12-09T14:00:00Z",
      "hours": 2.0,
      "capacity_hours": 4.0,
      "used_hours": 2.0,
      "tasks": [
        {
          "machine_id": "vmc-1",
          "machine_name": "VMC 1",
          "task_id": "tighten_and_align",
          "title": {
            "en": "Tighten mounts, check alignment, and balance rotating parts",
            "hi": "माउंट कसें, एलाइनमेंट ठीक करें और घूमने वाले हिस्से संतुलित करें",
            "mr": "माउंट घट्ट करा, अलाईनमेंट तपासा आणि फिरणारे भाग बॅलन्स करा"
          },
          "est_hours": 2.0,
          "parts": ["Alignment shims", "Spring washers / locknuts"],
          "verdict": "FIX_THIS_WEEK"
        }
      ]
    },
    {
      "id": "sun-am",
      "label": "Sunday 08:00",
      "start": "2026-12-13T08:00:00Z",
      "hours": 4.0,
      "capacity_hours": 8.0,
      "used_hours": 0.0,
      "tasks": []
    }
  ],
  "unplaced": []
}
```

## 4. Multilingual Work Order (LOTO Safety Always First)
`POST /api/workorder` with `"lang": "hi"`

Response (`200 OK`):
```json
{
  "machine_id": "cnc-lathe-1",
  "machine_name": "CNC Lathe 1",
  "lang": "hi",
  "steps": [
    {"id": "S1", "kind": "safety", "text": "ऑपरेटर को सूचित करें और मशीन को पूरी तरह बंद करें।"},
    {"id": "S2", "kind": "safety", "text": "लॉक-आउट / टैग-आउट (LOTO) करें: मुख्य बिजली बंद करें, ताला लगाएं और चेतावनी टैग लगाएं।"},
    {"id": "S3", "kind": "safety", "text": "जीरो एनर्जी जांचें: स्टार्ट बटन दबाकर बिजली न होने की पुष्टि करें और सभी घूमते पुर्जे रुकने का इंतजार करें।"},
    {"id": "S4", "kind": "safety", "text": "जरूरी सुरक्षा उपकरण (PPE) पहनें: सेफ्टी चश्मा, दस्ताने और सेफ्टी जूते।"},
    {"id": "CHK-1", "kind": "check", "text": "बियरिंग हाउसिंग में धातु के कण, गड्ढे या ढीलापन जांचें"},
    {"id": "CHK-2", "kind": "check", "text": "शाफ्ट जर्नल और बियरिंग सीट पर खरोंच की जांच करें"},
    {"id": "TSK-1", "kind": "task", "text": "खराब बियरिंग बदलें और हाउसिंग में नया ग्रीस भरें"},
    {"id": "C1", "kind": "closing", "text": "सभी औजार हटाएं, सेफ्टी गार्ड लगाएं, LOTO ताला खोलें और बिना लोड के टेस्ट रन करें।"},
    {"id": "C2", "kind": "closing", "text": "मशीन को उत्पादन के लिए सौंपने से पहले यंत्र ऐप में नई रीडिंग दर्ज करें।"}
  ],
  "est_hours": 3.0,
  "parts": ["Replacement bearing", "High-temp bearing grease", "Shaft seal"],
  "source": "template"
}
```

## 5. Voice Note Parsing (`POST /api/parse-voice`)
Request:
```json
{"text": "CNC Lathe 1 vibration 5.8 bearing 76", "lang": "en", "fleet_names": ["CNC Lathe 1"]}
```
When `"ai": "template"` or speech does not match explicit multilingual rules, the parser falls back safely with `unparsed_text` preserved; matched rules/numbers return structured meter or quick-check fields with `"source": "template"` or `"source": "gemini"`.
