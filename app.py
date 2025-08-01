from flask import Flask, request, jsonify
from flask_cors import CORS
import random

app = Flask(__name__)
CORS(app)

from config import COMBOS, AVAILABLE_ITEMS

def calculate_seek(steps, sequence_len):
    return {
        "total_seek": sum(s["seek"] for s in steps),
        "average_seek": sum(s["seek"] for s in steps)/sequence_len,
        "animation_steps": steps
    }

def FCFS(sequence, start):
    path = [start] + sequence
    steps = [{"from": path[i], "to": path[i+1], "seek": abs(path[i+1]-path[i])} 
            for i in range(len(path)-1)]
    return calculate_seek(steps[1:], len(sequence))

def SSTF(sequence, start):
    temp = sequence.copy()
    current = start
    steps = []
    while temp:
        closest = min(temp, key=lambda x: abs(x - current))
        steps.append({"from": current, "to": closest, "seek": abs(closest - current)})
        current = closest
        temp.remove(closest)
    return calculate_seek(steps, len(sequence))

def SCAN(seq, start, direction):
    temp = seq.copy()
    left = sorted([n for n in temp if n < start], reverse=True)
    right = sorted([n for n in temp if n >= start])
    path = [start] + left + ([0] if direction == "Left" else []) + right
    if direction == "Right": path += [99]
    steps = [{"from": path[i], "to": path[i+1], "seek": abs(path[i+1]-path[i])} 
            for i in range(len(path)-1)]
    return calculate_seek([s for s in steps if s["to"] in seq], len(seq))

def CSCAN(seq, start, direction):
    temp = seq.copy()
    left = sorted([n for n in temp if n < start], reverse=True)
    right = sorted([n for n in temp if n >= start])
    path = [start] + left + [0, 99] + right
    if direction == "Right": path = [start] + right + [99, 0] + left
    steps = [{"from": path[i], "to": path[i+1], "seek": abs(path[i+1]-path[i])} 
            for i in range(len(path)-1)]
    return calculate_seek([s for s in steps if s["to"] in seq], len(seq))

def LOOK(seq, start, direction):
    temp = seq.copy()
    left = sorted([n for n in temp if n < start], reverse=True)
    right = sorted([n for n in temp if n >= start])
    path = [start] + (left + right if direction == "Left" else right + left)
    steps = [{"from": path[i], "to": path[i+1], "seek": abs(path[i+1]-path[i])} 
            for i in range(len(path)-1)]
    return calculate_seek(steps, len(seq))

def CLOOK(seq, start, direction):
    temp = seq.copy()
    left = sorted([n for n in temp if n < start], reverse=True)
    right = sorted([n for n in temp if n >= start])
    path = [start] + (left + sorted(right, reverse=True) if direction == "Left" 
                     else right + sorted(left))
    steps = [{"from": path[i], "to": path[i+1], "seek": abs(path[i+1]-path[i])} 
            for i in range(len(path)-1)]
    return calculate_seek(steps, len(seq))

@app.route('/combos', methods=['GET'])
def get_combos():
    combo_details = {
        combo_id: {"items": items, "id": combo_id}
        for combo_id, items in COMBOS.items()
    }
    return jsonify({"combos": combo_details})

@app.route('/items', methods=['GET'])
def get_items():
    return jsonify({"items": AVAILABLE_ITEMS})

@app.route('/simulate', methods=['POST'])
def simulate():
    data = request.json
    
    if not data or 'comboId' not in data:
        return jsonify({"error": "Missing required field 'comboId'"}), 400
    
    combo_id = data.get('comboId')
    start = data.get('start', 50)
    
    if not (0 <= start <= 99):
        return jsonify({"error": "Start position must be between 0-99"}), 400
    
    custom_items = data.get('items')
    if custom_items and any(item not in AVAILABLE_ITEMS for item in custom_items):
        return jsonify({"error": "Invalid items in custom combo"}), 400
    
    if combo_id == 'custom' and custom_items:
        # Generate sequence for custom items
        sequence = [AVAILABLE_ITEMS[item_id]["location"] for item_id in custom_items]
    else:
        sequence = COMBOS.get(combo_id)
        if not sequence:
            return jsonify({"error": "Invalid combo"}), 400

    algorithms = {
        "FCFS": FCFS(sequence, start),
        "SSTF": SSTF(sequence, start),
        "SCAN": min(SCAN(sequence, start, "Left"), SCAN(sequence, start, "Right"), 
                   key=lambda x: x["average_seek"]),
        "CSCAN": min(CSCAN(sequence, start, "Left"), CSCAN(sequence, start, "Right"), 
                    key=lambda x: x["average_seek"]),
        "LOOK": min(LOOK(sequence, start, "Left"), LOOK(sequence, start, "Right"), 
                   key=lambda x: x["average_seek"]),
        "CLOOK": min(CLOOK(sequence, start, "Left"), CLOOK(sequence, start, "Right"), 
                    key=lambda x: x["average_seek"])
    }

    best = min(algorithms.items(), key=lambda x: x[1]["average_seek"])
    
    return jsonify({
        "comboId": combo_id,
        "algorithm": best[0],
        "totalSeek": best[1]["total_seek"],
        "averageSeek": round(best[1]["average_seek"], 2),
        "animationSteps": best[1]["animation_steps"],
        "sequence": [step["to"] for step in best[1]["animation_steps"]],
        "items": sequence,
        "start": start
    })

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5001)