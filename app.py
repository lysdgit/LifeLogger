from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import mysql.connector
import json
import os

app = Flask(__name__, static_folder='.', static_url_path='')
CORS(app)

db_config = {
    'host': 'mysql.com',
    'user': 'user',
    'password': 'b3e2a2ed0',
    'database': 'upload'
}

def get_db_connection():
    return mysql.connector.connect(**db_config)

@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/api/register', methods=['POST'])
def register():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    
    if not username or not password:
        return jsonify({'error': 'Username and password required'}), 400
    
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("INSERT INTO lifelog_user (username, password) VALUES (%s, %s)", (username, password))
        conn.commit()
        return jsonify({'message': 'User registered successfully'}), 201
    except mysql.connector.Error as err:
        return jsonify({'error': str(err)}), 400
    finally:
        cursor.close()
        conn.close()

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT id, username FROM lifelog_user WHERE username = %s AND password = %s", (username, password))
    user = cursor.fetchone()
    cursor.close()
    conn.close()
    
    if user:
        return jsonify(user), 200
    else:
        return jsonify({'error': 'Invalid credentials'}), 401

@app.route('/api/logs', methods=['POST'])
def save_log():
    data = request.json
    user_id = data.get('user_id')
    log_type = data.get('type')
    timestamp = data.get('timestamp')
    isoDate = data.get('isoDate')
    details = data.get('details')
    
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO lifelog_data (user_id, type, timestamp, isoDate, details) VALUES (%s, %s, %s, %s, %s)",
            (user_id, log_type, timestamp, isoDate, json.dumps(details))
        )
        conn.commit()
        return jsonify({'message': 'Log saved successfully'}), 201
    except mysql.connector.Error as err:
        return jsonify({'error': str(err)}), 400
    finally:
        cursor.close()
        conn.close()

@app.route('/api/logs', methods=['GET'])
def get_logs():
    user_id = request.args.get('user_id')
    isoDate = request.args.get('isoDate')
    
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute(
        "SELECT type, timestamp, isoDate, details FROM lifelog_data WHERE user_id = %s AND isoDate = %s",
        (user_id, isoDate)
    )
    logs = cursor.fetchall()
    
    # Parse JSON details and format dates
    for log in logs:
        if isinstance(log['isoDate'], (str,)):
            pass
        else:
            # Handle date objects from MySQL
            log['isoDate'] = log['isoDate'].strftime('%Y-%m-%d')
            
        if log['details']:
            log.update(json.loads(log['details']))
            del log['details']
            
    cursor.close()
    conn.close()
    return jsonify(logs), 200

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
