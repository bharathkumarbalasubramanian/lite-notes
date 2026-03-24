import sqlite3
import subprocess
from datetime import datetime
from flask import Flask, request, jsonify
import os
import re

app = Flask(__name__, static_folder='static', static_url_path='')
DB_PATH = 'my_sovereign_data.db'

def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''CREATE TABLE IF NOT EXISTS vault 
                      (id INTEGER PRIMARY KEY, category TEXT, content TEXT, timestamp TEXT)''')
    conn.commit()
    conn.close()

# Initialize DB on startup
init_db()

@app.route('/')
def index():
    return app.send_static_file('index.html')

@app.route('/api/consent', methods=['POST'])
def consent():
    """Simulates the cryptographic consent logging."""
    data = request.json
    if data and data.get('consent') == True:
        return jsonify({"status": "consent_granted"})
    return jsonify({"status": "denied"}), 403

@app.route('/api/notes', methods=['POST'])
def add_note():
    data = request.json
    note = data.get('content')
    consent_granted = data.get('consent')

    # The Hushh Philosophy: No data moves without a 'Y'
    if not consent_granted:
        return jsonify({"error": "Action blocked. User denied consent."}), 403
    
    if not note:
        return jsonify({"error": "Note content is empty."}), 400

    category = "Uncategorized"
    
    # 3. AI Reasoning (Local Ollama)
    try:
        # Calls Ollama directly from the local machine
        prompt = f"Categorize this note in 1 short word (e.g., Health, Finance, Work, Idea, Personal, Shopping): {note}"
        result = subprocess.run(
            ['ollama', 'run', 'llama3', prompt],
            capture_output=True, text=True, timeout=45
        )
        if result.returncode == 0:
            # Llama3 might output some thinking or extra text, parse out the last alphabetic word
            raw_output = result.stdout.strip()
            if raw_output:
                # Get the last non-empty line
                lines = [line.strip() for line in raw_output.split('\n') if line.strip()]
                if lines:
                    last_line = lines[-1]
                    word = re.sub(r'[^a-zA-Z]', '', last_line)
                    if word:
                        category = word.capitalize()
    except Exception as e:
        print(f"Ollama local execution error or timeout: {e}")
        pass

    # Save to Vault
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("INSERT INTO vault (category, content, timestamp) VALUES (?, ?, ?)", 
                   (category, note, datetime.now().isoformat()))
    note_id = cursor.lastrowid
    conn.commit()
    conn.close()

    return jsonify({
        "status": "success",
        "message": f"Success! Note classified as '{category}' and locked in your vault.",
        "note": {
            "id": note_id,
            "category": category,
            "content": note,
            "timestamp": datetime.now().isoformat()
        }
    })

@app.route('/api/vault', methods=['GET'])
def get_vault():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT id, category, content, timestamp FROM vault ORDER BY id DESC")
    rows = cursor.fetchall()
    conn.close()

    notes = []
    for row in rows:
        # Simple ISO format string manipulation for prettier display
        date_obj = datetime.fromisoformat(row[3])
        formatted_date = date_obj.strftime("%b %d, %Y %H:%M")

        notes.append({
            "id": row[0],
            "category": row[1],
            "content": row[2],
            "timestamp": formatted_date
        })
    
    return jsonify({"notes": notes})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
