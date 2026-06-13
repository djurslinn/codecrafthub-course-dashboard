# app.py
# A beginner-friendly Flask REST API for CodeCraftHub
# - Stores course data in a JSON file named "courses.json"
# - Provides CRUD operations under /api/courses
# - Auto-generates IDs starting from 1
# - Creates courses.json automatically if it doesn't exist
# - Includes thorough error handling and helpful comments

from flask import Flask, request, jsonify
from flask_cors import CORS
from datetime import datetime
import json
import os

# ------------------------------------------------------------
# Configuration
# ------------------------------------------------------------

# Base directory of this script, so the data file sits next to app.py
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Data file path (store in the same folder as this script)
DATA_FILE = os.path.join(BASE_DIR, "courses.json")

# Allowed status values
ALLOWED_STATUSES = ["Not Started", "In Progress", "Completed"]

# ------------------------------------------------------------
# Helper functions (data access and validation)
# ------------------------------------------------------------

def ensure_data_file():
    """
    Ensure the data file exists. If it doesn't, create it with an empty list [].
    This satisfies requirement to automatically create courses.json if missing.
    """
    if not os.path.exists(DATA_FILE):
        try:
            with open(DATA_FILE, "w", encoding="utf-8") as f:
                json.dump([], f, indent=2)
        except OSError as e:
            # File system issues are rare here; print to console for debugging
            print(f"Error creating data file {DATA_FILE}: {e}")

def load_courses():
    """
    Load and return the list of courses from the JSON file.
    If the file is empty or invalid, return an empty list.
    """
    try:
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            if isinstance(data, list):
                return data
            return []
    except json.JSONDecodeError:
        # Malformed JSON, treat as empty
        return []
    except OSError as e:
        # File read error
        raise RuntimeError(f"Failed to read data file: {e}")

def save_courses(courses):
    """
    Save the list of courses back to the JSON file.
    Raises OSError on failure to let caller handle it.
    """
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(courses, f, indent=2)

def next_id(courses):
    """
    Compute the next auto-generated ID.
    Starts at 1 if the list is empty.
    """
    if not courses:
        return 1
    max_id = max((course.get("id", 0) for course in courses), default=0)
    return max_id + 1

def find_course(courses, course_id):
    """
    Find and return a course by its id. Return None if not found.
    """
    for course in courses:
        if course.get("id") == course_id:
            return course
    return None

def validate_course_payload(payload, require_all=True):
    """
    Validate the course payload.
    - When require_all is True, all required fields must be present.
    - Validates types, target_date format, and status value.
    Returns (is_valid, message).
    """
    if not isinstance(payload, dict):
        return False, "Invalid payload: expected a JSON object"

    required_fields = ["name", "description", "target_date", "status"]
    if require_all:
        for field in required_fields:
            if field not in payload:
                return False, f"Missing required field: {field}"

    if "name" in payload and not isinstance(payload["name"], str):
        return False, "Field 'name' must be a string"

    if "description" in payload and not isinstance(payload["description"], str):
        return False, "Field 'description' must be a string"

    if "target_date" in payload:
        try:
            datetime.strptime(payload["target_date"], "%Y-%m-%d")
        except ValueError:
            return False, "Field 'target_date' must be in YYYY-MM-DD format"

    if "status" in payload:
        if payload["status"] not in ALLOWED_STATUSES:
            return False, (
                f"Invalid status: {payload['status']}. "
                f"Allowed values: {', '.join(ALLOWED_STATUSES)}"
            )

    return True, ""

# ------------------------------------------------------------
# Flask app and routes
# ------------------------------------------------------------

app = Flask(__name__)
CORS(app)

# Create the data file on startup if it doesn't exist
ensure_data_file()

@app.route("/api/courses", methods=["GET"])
def get_all_courses():
    """
    GET /api/courses
    - Return all courses as a JSON array
    """
    try:
        courses = load_courses()
        return jsonify(courses), 200
    except RuntimeError as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/courses", methods=["POST"])
def create_course():
    """
    POST /api/courses
    - Create a new course with auto-generated id and created_at timestamp
    - Required fields: name, description, target_date (YYYY-MM-DD), status
    """
    if not request.is_json:
        return jsonify({"error": "Request content-type must be application/json"}), 400

    payload = request.get_json(silent=True)
    ok, msg = validate_course_payload(payload, require_all=True)
    if not ok:
        return jsonify({"error": msg}), 400

    try:
        courses = load_courses()
    except RuntimeError as e:
        return jsonify({"error": str(e)}), 500

    cid = next_id(courses)
    new_course = {
        "id": cid,
        "name": payload["name"],
        "description": payload["description"],
        "target_date": payload["target_date"],
        "status": payload["status"],
        "created_at": datetime.utcnow().isoformat() + "Z"
    }

    courses.append(new_course)

    try:
        save_courses(courses)
    except OSError as e:
        return jsonify({"error": f"Failed to write data file: {e}"}), 500

    return jsonify(new_course), 201

@app.route("/api/courses/<int:course_id>", methods=["GET"])
def get_course(course_id):
    """
    GET /api/courses/<id>
    - Retrieve a specific course by ID
    - Returns 404 if not found
    """
    try:
        courses = load_courses()
    except RuntimeError as e:
        return jsonify({"error": str(e)}), 500

    course = find_course(courses, course_id)
    if course is None:
        return jsonify({"error": "Course not found"}), 404

    return jsonify(course), 200

@app.route("/api/courses/<int:course_id>", methods=["PUT"])
def update_course(course_id):
    """
    PUT /api/courses/<id>
    - Update an existing course entirely (all fields required)
    - Replaces id with same value; updates created_at is not changed (keeps original)
      If you want to update created_at too, remove that constraint.
    """
    if not request.is_json:
        return jsonify({"error": "Request content-type must be application/json"}), 400

    payload = request.get_json(silent=True)
    ok, msg = validate_course_payload(payload, require_all=True)
    if not ok:
        return jsonify({"error": msg}), 400

    try:
        courses = load_courses()
    except RuntimeError as e:
        return jsonify({"error": str(e)}), 500

    course = find_course(courses, course_id)
    if course is None:
        return jsonify({"error": "Course not found"}), 404

    # Preserve created_at, but update core fields
    course.update({
        "name": payload["name"],
        "description": payload["description"],
        "target_date": payload["target_date"],
        "status": payload["status"]
        # created_at intentionally left untouched
    })

    try:
        save_courses(courses)
    except OSError as e:
        return jsonify({"error": f"Failed to write data file: {e}"}), 500

    return jsonify(course), 200

@app.route("/api/courses/<int:course_id>", methods=["DELETE"])
def delete_course(course_id):
    """
    DELETE /api/courses/<id>
    - Delete a course by ID
    - Returns a success message if deleted, 404 if not found
    """
    try:
        courses = load_courses()
    except RuntimeError as e:
        return jsonify({"error": str(e)}), 500

    course = find_course(courses, course_id)
    if course is None:
        return jsonify({"error": "Course not found"}), 404

    courses = [c for c in courses if c.get("id") != course_id]

    try:
        save_courses(courses)
    except OSError as e:
        return jsonify({"error": f"Failed to write data file: {e}"}), 500

    return jsonify({"message": f"Course {course_id} deleted"}), 200


@app.route("/api/courses/stats", methods=["GET"])
def get_course_stats():
    """
    GET /api/courses/stats

    Returns:
    {
        "total": <int>,
        "by_status": {
            "Not Started": <int>,
            "In Progress": <int>,
            "Completed": <int>
        }
    }
    """
    try:
        courses = load_courses()
    except RuntimeError as e:
        return jsonify({"error": str(e)}), 500

    # Total number of courses
    total = len(courses)

    # Initialize counts for known statuses
    by_status = {status: 0 for status in ALLOWED_STATUSES}

    # Count occurrences of each status
    for course in courses:
        status = course.get("status")
        if status in by_status:
            by_status[status] += 1

    return jsonify({
        "total": total,
        "by_status": by_status
    }), 200

# ------------------------------------------------------------
# Run the app
# ------------------------------------------------------------

if __name__ == "__main__":
    # Ensure the data file exists before starting the server
    ensure_data_file()
    app.run(debug=True)