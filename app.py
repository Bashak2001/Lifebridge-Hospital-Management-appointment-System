from functools import wraps
from pathlib import Path
from flask import Flask, jsonify, request, send_from_directory, session
import mysql.connector
from werkzeug.security import generate_password_hash, check_password_hash

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR.parent / "frontend"

app = Flask(
    __name__,
    static_folder=str(FRONTEND_DIR),
    static_url_path="/static"
)

app.secret_key = "hms-secret-key-2026"


def login_required(function):
    @wraps(function)
    def wrapper(*args, **kwargs):
        if "user_id" not in session:
            return jsonify({"message": "Please login first"}), 401

        return function(*args, **kwargs)

    return wrapper

def role_required(*allowed_roles):
    def decorator(function):
        @wraps(function)
        def wrapper(*args, **kwargs):
            if "user_id" not in session:
                return jsonify({"message": "Please login first"}), 401

            if session.get("role") not in allowed_roles:
                return jsonify({"message": "You do not have permission"}), 403

            return function(*args, **kwargs)
        return wrapper
    return decorator

def get_db_connection():
    return mysql.connector.connect(
        host="localhost",
        user="root",
        password="abishek1234",
        database="abdb"
    )
def create_admin_account():
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "SELECT id FROM users WHERE username = %s",
            ("admin",)
        )

        existing_admin = cursor.fetchone()

        if existing_admin:
            print("Admin account already exists.")
            return

        password_hash = generate_password_hash("Admin@123")

        cursor.execute(
            """
            INSERT INTO users
            (full_name, username, password_hash, role)
            VALUES (%s, %s, %s, %s)
            """,
            ("System Administrator", "admin", password_hash, "Admin")
        )

        connection.commit()
        print("Admin account created successfully.")

    finally:
        cursor.close()
        connection.close()

@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()

    return jsonify({
        "message": "Logout successful"
    }), 200

@app.route("/api/me", methods=["GET"])
@login_required
def get_current_user():
    return jsonify({
        "id": session.get("user_id"),
        "username": session.get("username"),
        "role": session.get("role")
    }), 200

@app.route("/api/users", methods=["GET"])
@login_required
@role_required("Admin")
def get_users():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    cursor.execute("""
        SELECT id, full_name, username, role, doctor_id
        FROM users
        ORDER BY id DESC
    """)

    users = cursor.fetchall()

    cursor.close()
    connection.close()

    return jsonify(users), 200

# Admin and Receptionist: View Appointment Requests
@app.route("/api/appointment-requests", methods=["GET"])
@login_required
def get_appointment_requests():

    if session.get("role") not in ["Admin", "Receptionist"]:
        return jsonify({"message": "Access denied"}), 403

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    cursor.execute("""
        SELECT
            appointment_requests.id,
            appointment_requests.patient_name,
            appointment_requests.patient_phone,
            appointment_requests.preferred_date,
            appointment_requests.status,
            appointment_requests.created_at,
            doctors.name AS doctor_name,
            doctors.specialization
        FROM appointment_requests
        LEFT JOIN doctors
        ON appointment_requests.preferred_doctor_id = doctors.id
        ORDER BY appointment_requests.created_at DESC
    """)

    requests = cursor.fetchall()

    cursor.close()
    connection.close()

    return jsonify(requests), 200

# Contact Messages API
@app.route("/api/contact-messages", methods=["GET"])
@login_required
def get_contact_messages():

    if session.get("role") != "Admin":
        return jsonify({"message": "Access denied"}), 403

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                id,
                name,
                email,
                subject,
                message,
                created_at
            FROM contact_messages
            ORDER BY created_at DESC
        """)

        messages = cursor.fetchall()

        return jsonify(messages), 200

    except Exception as e:
        print("Contact Messages Error:", e)
        return jsonify({"message": "Unable to load contact messages."}), 500

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()   

# Delete Contact Message API
@app.route("/api/contact-messages/<int:message_id>", methods=["DELETE"])
@login_required
def delete_contact_message(message_id):

    if session.get("role") != "Admin":
        return jsonify({"message": "Access denied"}), 403

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            "DELETE FROM contact_messages WHERE id = %s",
            (message_id,)
        )

        if cursor.rowcount == 0:
            return jsonify({"message": "Message not found."}), 404

        connection.commit()

        return jsonify({
            "message": "Message deleted successfully!"
        }), 200

    except Exception as e:
        if connection:
            connection.rollback()

        print("Delete Contact Message Error:", e)

        return jsonify({
            "message": "Unable to delete message."
        }), 500

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

# Admin and Receptionist: Update Appointment Request Status
@app.route("/api/appointment-requests/<int:request_id>", methods=["PUT"])
@login_required
def update_appointment_request(request_id):

    if session.get("role") not in ["Admin", "Receptionist"]:
        return jsonify({"message": "Access denied"}), 403

    data = request.get_json()
    status = data.get("status")

    if status not in ["Pending", "Contacted", "Confirmed", "Rejected"]:
        return jsonify({"message": "Invalid status"}), 400

    connection = get_db_connection()
    cursor = connection.cursor()

    cursor.execute("""
        UPDATE appointment_requests
        SET status = %s
        WHERE id = %s
    """, (status, request_id))

    connection.commit()

    if cursor.rowcount == 0:
        cursor.close()
        connection.close()
        return jsonify({"message": "Appointment request not found"}), 404

    cursor.close()
    connection.close()

    return jsonify({
        "message": "Appointment request status updated successfully"
    }), 200

# Receptionist: Confirm Appointment Request
@app.route("/api/appointment-requests/<int:request_id>/confirm", methods=["POST"])
@login_required
def confirm_appointment_request(request_id):

    if session.get("role") not in ["Admin", "Receptionist"]:
        return jsonify({"message": "Access denied"}), 403

    data = request.get_json(silent=True) or {}
    appointment_time = data.get("appointment_time")

    if not appointment_time:
        return jsonify({
            "message": "Appointment time is required"
        }), 400

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT *
            FROM appointment_requests
            WHERE id = %s
            FOR UPDATE
        """, (request_id,))

        request_data = cursor.fetchone()

        if not request_data:
            connection.rollback()
            return jsonify({
                "message": "Appointment request not found"
            }), 404

        if request_data["status"] == "Confirmed":
            connection.rollback()
            return jsonify({
                "message": "This request is already confirmed"
            }), 400

        if request_data["status"] == "Rejected":
            connection.rollback()
            return jsonify({
                "message": "Rejected request cannot be confirmed"
            }), 400

        doctor_id = request_data["preferred_doctor_id"]

        if not doctor_id:
            connection.rollback()
            return jsonify({
                "message": "No preferred doctor selected"
            }), 400

        cursor.execute("""
            SELECT name
            FROM doctors
            WHERE id = %s
        """, (doctor_id,))

        doctor = cursor.fetchone()

        if not doctor:
            connection.rollback()
            return jsonify({
                "message": "Doctor not found"
            }), 404

        cursor.execute("""
            INSERT INTO appointments
            (patient_name, doctor_name, appointment_date,
             appointment_time, reason)
            VALUES (%s, %s, %s, %s, %s)
        """, (
            request_data["patient_name"],
            doctor["name"],
            request_data["preferred_date"],
            appointment_time,
            "Public appointment request"
        ))

        cursor.execute("""
            UPDATE appointment_requests
            SET status = 'Confirmed'
            WHERE id = %s
        """, (request_id,))

        connection.commit()

        return jsonify({
            "message": "Appointment confirmed and booked successfully"
        }), 201

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()

@app.route("/api/users", methods=["POST"])
@login_required
@role_required("Admin")
def create_user():
    data = request.get_json(silent=True) or {}

    full_name = data.get("full_name")
    username = data.get("username")
    password = data.get("password")
    role = data.get("role")
    doctor_id = data.get("doctor_id")

    if not full_name or not username or not password or not role:
        return jsonify({"message": "All required fields must be filled"}), 400

    if role not in ["Admin", "Doctor", "Receptionist"]:
        return jsonify({"message": "Invalid role"}), 400

    if role == "Doctor":
        if not doctor_id or not str(doctor_id).isdigit():
            return jsonify({"message": "Valid Doctor ID is required"}), 400

        doctor_id = int(doctor_id)

        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            "SELECT id FROM doctors WHERE id = %s",
            (doctor_id,)
        )

        doctor = cursor.fetchone()
        cursor.close()
        connection.close()

        if not doctor:
            return jsonify({"message": "Doctor not found"}), 404
    else:
        doctor_id = None

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        password_hash = generate_password_hash(password)

        cursor.execute("""
            INSERT INTO users
            (full_name, username, password_hash, role, doctor_id)
            VALUES (%s, %s, %s, %s, %s)
        """, (full_name, username, password_hash, role, doctor_id))

        connection.commit()

        return jsonify({"message": "User created successfully"}), 201

    except mysql.connector.IntegrityError:
        return jsonify({"message": "Username already exists"}), 409

    finally:
        cursor.close()
        connection.close()



@app.route("/api/users/<int:user_id>", methods=["PUT"])
@login_required
@role_required("Admin")
def update_user(user_id):
    data = request.get_json(silent=True) or {}

    full_name = data.get("full_name")
    username = data.get("username")
    role = data.get("role")
    doctor_id = data.get("doctor_id")
    password = data.get("password")

    if not full_name or not username or not role:
        return jsonify({"message": "All required fields must be filled"}), 400

    if role not in ["Admin", "Doctor", "Receptionist"]:
        return jsonify({"message": "Invalid role"}), 400

    if role == "Doctor":
        if not doctor_id or not str(doctor_id).isdigit():
            return jsonify({"message": "Valid Doctor ID is required"}), 400

        doctor_id = int(doctor_id)

        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            "SELECT id FROM doctors WHERE id = %s",
            (doctor_id,)
        )

        doctor = cursor.fetchone()
        cursor.close()
        connection.close()

        if not doctor:
            return jsonify({"message": "Doctor not found"}), 404
    else:
        doctor_id = None

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        if password:
            password_hash = generate_password_hash(password)

            cursor.execute("""
                UPDATE users
                SET full_name = %s, username = %s, role = %s,
                    doctor_id = %s, password_hash = %s
                WHERE id = %s
            """, (full_name, username, role, doctor_id, password_hash, user_id))
        else:
            cursor.execute("""
                UPDATE users
                SET full_name = %s, username = %s, role = %s,
                    doctor_id = %s
                WHERE id = %s
            """, (full_name, username, role, doctor_id, user_id))

        if cursor.rowcount == 0:
            cursor.execute(
                "SELECT id FROM users WHERE id = %s",
                (user_id,)
            )

            if not cursor.fetchone():
                return jsonify({"message": "User not found"}), 404

        connection.commit()

        return jsonify({"message": "User updated successfully"}), 200

    except mysql.connector.IntegrityError:
        return jsonify({"message": "Username already exists"}), 409

    finally:
        cursor.close()
        connection.close()

    try:
        password_hash = generate_password_hash(password)

        cursor.execute("""
            INSERT INTO users (full_name, username, password_hash, role, doctor_id)
            VALUES (%s, %s, %s, %s, %s)
        """, (full_name, username, password_hash, role, doctor_id))

        connection.commit()

        return jsonify({"message": "User created successfully"}), 201

    except mysql.connector.IntegrityError:
        return jsonify({"message": "Username already exists"}), 409

    finally:
        cursor.close()
        connection.close()
        

@app.route("/api/users/<int:user_id>", methods=["DELETE"])
@login_required
@role_required("Admin")
def delete_user(user_id):

    if user_id == session.get("user_id"):
        return jsonify({"message": "You cannot delete your own account"}), 400

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "SELECT id, role FROM users WHERE id = %s",
            (user_id,)
        )
        user = cursor.fetchone()

        if not user:
            return jsonify({"message": "User not found"}), 404

        if user[1] == "Admin":
            cursor.execute(
                "SELECT COUNT(*) FROM users WHERE role = 'Admin'"
            )
            admin_count = cursor.fetchone()[0]

            if admin_count <= 1:
                return jsonify({"message": "Cannot delete the last Admin"}), 400

        cursor.execute(
            "DELETE FROM users WHERE id = %s",
            (user_id,)
        )

        connection.commit()

        return jsonify({"message": "User deleted successfully"}), 200

    finally:
        cursor.close()
        connection.close()
@app.route("/")
def home():
    if "user_id" not in session:
        return send_from_directory(FRONTEND_DIR, "login.html")

    return send_from_directory(FRONTEND_DIR, "index.html")
@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json()

    username = data.get("username")
    password = data.get("password")

    if not username or not password:
        return jsonify({"message": "Username and password are required"}), 400

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            "SELECT * FROM users WHERE username = %s",
            (username,)
        )

        user = cursor.fetchone()

        if user and check_password_hash(user["password_hash"], password):

            session["user_id"] = user["id"]
            session["username"] = user["username"]
            session["role"] = user["role"]

            return jsonify({
                "message": "Login successful",
                "user": {
                    "id": user["id"],
                    "full_name": user["full_name"],
                    "username": user["username"],
                    "role": user["role"]
                }
            }), 200

        return jsonify({"message": "Invalid username or password"}), 401

    finally:
        cursor.close()
        connection.close()
@app.route("/api/health")
@login_required
def health_check():
    try:
        connection = get_db_connection()
        connection.close()
        return jsonify({
            "message": "MySQL Database connected!",
            "status": "success"
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# Contact Form API
@app.route("/api/contact", methods=["POST"])
def submit_contact_message():
    data = request.get_json()

    name = data.get("name", "").strip()
    email = data.get("email", "").strip()
    subject = data.get("subject", "").strip()
    message = data.get("message", "").strip()

    if not name or not email or not subject or not message:
        return jsonify({
            "message": "All fields are required."
        }), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        sql = """
            INSERT INTO contact_messages
            (name, email, subject, message)
            VALUES (%s, %s, %s, %s)
        """

        values = (name, email, subject, message)
        cursor.execute(sql, values)
        connection.commit()

        return jsonify({
            "message": "Your message has been submitted successfully!",
            "status": "success"
        }), 201

    except Exception as e:
        if connection:
            connection.rollback()

        print("Contact Form Error:", e)

        return jsonify({
            "message": "Unable to submit your message."
        }), 500

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()


@app.route("/api/tables")
@login_required
def tables():
    connection = get_db_connection()
    cursor = connection.cursor()
    cursor.execute("SHOW TABLES")
    result = [row[0] for row in cursor.fetchall()]
    cursor.close()
    connection.close()
    return jsonify(result)

# Update a doctor
@app.route("/api/doctors/<int:doctor_id>", methods=["PUT"])
@login_required
def update_doctor(doctor_id):

    if session.get("role") != "Admin":
        return jsonify({"message": "You do not have permission"}), 403

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        data = request.get_json(silent=True) or {}

        name = data.get("name", "").strip()
        specialization = data.get("specialization")
        phone = data.get("phone")

        if not name:
            return jsonify({
                "error": "Doctor name is required"
            }), 400

        cursor.execute("""
            UPDATE doctors
            SET name = %s,
                specialization = %s,
                phone = %s
            WHERE id = %s
        """, (name, specialization, phone, doctor_id))

        connection.commit()

        if cursor.rowcount == 0:
            cursor.execute(
                "SELECT id FROM doctors WHERE id = %s",
                (doctor_id,)
            )
            if cursor.fetchone() is None:
                return jsonify({
                    "error": "Doctor not found"
                }), 404

        return jsonify({
            "message": "Doctor updated successfully"
        })

    finally:
        cursor.close()
        connection.close()

# Delete a doctor
@app.route("/api/doctors/<int:doctor_id>", methods=["DELETE"])
@login_required
def delete_doctor(doctor_id):

    if session.get("role") != "Admin":
        return jsonify({"message": "You do not have permission"}), 403

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "DELETE FROM doctors WHERE id = %s",
            (doctor_id,)
        )

        connection.commit()

        if cursor.rowcount == 0:
            return jsonify({
                "error": "Doctor not found"
            }), 404

        return jsonify({
            "message": "Doctor deleted successfully"
        })

    finally:
        cursor.close()
        connection.close()

# Public API: Get all doctors for Homepage
@app.route("/api/public/doctors", methods=["GET"])
def public_doctors():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    cursor.execute("""
        SELECT id, name, specialization, phone
        FROM doctors
        ORDER BY name ASC
    """)

    doctors = cursor.fetchall()

    cursor.close()
    connection.close()

    return jsonify(doctors)

# Public API: Submit Appointment Request
@app.route("/api/public/appointment-request", methods=["POST"])
def public_appointment_request():
    data = request.get_json()

    patient_name = data.get("patient_name")
    patient_phone = data.get("patient_phone")
    preferred_doctor_id = data.get("preferred_doctor_id")
    preferred_date = data.get("preferred_date")

    if not patient_name or not patient_phone or not preferred_date:
        return jsonify({
            "message": "Name, phone and preferred date are required"
        }), 400

    connection = get_db_connection()
    cursor = connection.cursor()

    cursor.execute("""
        INSERT INTO appointment_requests
        (patient_name, patient_phone, preferred_doctor_id, preferred_date)
        VALUES (%s, %s, %s, %s)
    """, (
        patient_name,
        patient_phone,
        preferred_doctor_id if preferred_doctor_id else None,
        preferred_date
    ))

    connection.commit()

    cursor.close()
    connection.close()

    return jsonify({
        "message": "Appointment request submitted successfully. Our team will contact you."
    }), 201

# Get and register doctors
@app.route("/api/doctors", methods=["GET", "POST"])
@login_required
def doctors():

    if request.method == "POST" and session.get("role") != "Admin":
        return jsonify({"message": "You do not have permission"}), 403

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        if request.method == "GET":
            cursor.execute("""
                SELECT id, name, specialization, phone
                FROM doctors
                ORDER BY id DESC
            """)

            rows = cursor.fetchall()

            result = [
                {
                    "id": row[0],
                    "name": row[1],
                    "specialization": row[2],
                    "phone": row[3]
                }
                for row in rows
            ]

            return jsonify(result)

        data = request.get_json(silent=True) or {}

        name = data.get("name", "").strip()

        if not name:
            return jsonify({
                "error": "Doctor name is required"
            }), 400

        cursor.execute("""
            INSERT INTO doctors (name, specialization, phone)
            VALUES (%s, %s, %s)
        """, (
            name,
            data.get("specialization"),
            data.get("phone")
        ))

        connection.commit()

        return jsonify({
            "message": "Doctor registered successfully",
            "id": cursor.lastrowid
        }), 201

    finally:
        cursor.close()
        connection.close()
    
# Get today's doctors on duty (Public API)
@app.route("/api/public/doctors/on-duty", methods=["GET"])
def public_doctors_on_duty():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    cursor.execute("""
        SELECT doctors.id, doctors.name,
               doctors.specialization, doctors.phone
        FROM doctors
        INNER JOIN doctor_duty
        ON doctors.id = doctor_duty.doctor_id
        WHERE doctor_duty.duty_date = CURDATE()
        AND doctor_duty.duty_status = 'On Duty'
        ORDER BY doctors.name ASC
    """)

    doctors = cursor.fetchall()

    cursor.close()
    connection.close()

    return jsonify(doctors)

# Admin: Add doctor duty schedule
@app.route("/api/doctor-duty", methods=["POST"])
@login_required
@role_required("Admin")
def add_doctor_duty():
    data = request.get_json()

    doctor_id = data.get("doctor_id")
    duty_date = data.get("duty_date")
    duty_status = data.get("duty_status", "On Duty")

    if not doctor_id or not duty_date:
        return jsonify({"message": "Doctor and duty date are required"}), 400

    if duty_status not in ["On Duty", "Off Duty"]:
        return jsonify({"message": "Invalid duty status"}), 400

    connection = get_db_connection()
    cursor = connection.cursor()

    cursor.execute("""
        INSERT INTO doctor_duty
        (doctor_id, duty_date, duty_status)
        VALUES (%s, %s, %s)
    """, (doctor_id, duty_date, duty_status))

    connection.commit()

    cursor.close()
    connection.close()

    return jsonify({"message": "Doctor duty added successfully"}), 201

# Admin: View all doctor duty schedules
@app.route("/api/doctor-duty", methods=["GET"])
@login_required
@role_required("Admin")
def get_doctor_duty():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    cursor.execute("""
        SELECT doctor_duty.id,
               doctor_duty.doctor_id,
               doctors.name AS doctor_name,
               doctors.specialization,
               doctor_duty.duty_date,
               doctor_duty.duty_status
        FROM doctor_duty
        INNER JOIN doctors
        ON doctor_duty.doctor_id = doctors.id
        ORDER BY doctor_duty.duty_date DESC
    """)

    duties = cursor.fetchall()

    cursor.close()
    connection.close()

    return jsonify(duties)

# Admin: Update doctor duty schedule
@app.route("/api/doctor-duty/<int:duty_id>", methods=["PUT"])
@login_required
@role_required("Admin")
def update_doctor_duty(duty_id):
    data = request.get_json()

    duty_status = data.get("duty_status")

    if duty_status not in ["On Duty", "Off Duty"]:
        return jsonify({"message": "Invalid duty status"}), 400

    connection = get_db_connection()
    cursor = connection.cursor()

    cursor.execute("""
        UPDATE doctor_duty
        SET duty_status = %s
        WHERE id = %s
    """, (duty_status, duty_id))

    connection.commit()

    if cursor.rowcount == 0:
        cursor.close()
        connection.close()
        return jsonify({"message": "Duty schedule not found"}), 404

    cursor.close()
    connection.close()

    return jsonify({"message": "Duty status updated successfully"})

# Admin: Delete doctor duty schedule
@app.route("/api/doctor-duty/<int:duty_id>", methods=["DELETE"])
@login_required
@role_required("Admin")
def delete_doctor_duty(duty_id):
    connection = get_db_connection()
    cursor = connection.cursor()

    cursor.execute("""
        DELETE FROM doctor_duty
        WHERE id = %s
    """, (duty_id,))

    connection.commit()

    if cursor.rowcount == 0:
        cursor.close()
        connection.close()
        return jsonify({"message": "Duty schedule not found"}), 404

    cursor.close()
    connection.close()

    return jsonify({"message": "Duty schedule deleted successfully"})

# Get and register patients
@app.route("/api/patients", methods=["GET", "POST"])
@login_required
def patients():

    if request.method == "POST" and session.get("role") not in ["Admin", "Receptionist"]:
        return jsonify({"message": "You do not have permission"}), 403

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        if request.method == "GET":
            cursor.execute("""
                SELECT id, name, age, gender, phone, address
                FROM patients ORDER BY id DESC
            """)
            rows = cursor.fetchall()
            result = [
                {
                    "id": r[0], "name": r[1], "age": r[2],
                    "gender": r[3], "phone": r[4], "address": r[5]
                }
                for r in rows
            ]
            return jsonify(result)

        data = request.get_json(silent=True) or {}
        name = data.get("name")
        if not name:
            return jsonify({"error": "Patient name is required"}), 400

        cursor.execute("""
            INSERT INTO patients (name, age, gender, phone, address)
            VALUES (%s, %s, %s, %s, %s)
        """, (
            name, data.get("age") or None, data.get("gender"),
            data.get("phone"), data.get("address")
        ))
        connection.commit()
        return jsonify({
            "message": "Patient registered successfully",
            "id": cursor.lastrowid
        }), 201

    finally:
        cursor.close()
        connection.close()

# Update a patient
@app.route("/api/patients/<int:patient_id>", methods=["PUT"])
@login_required
def update_patient(patient_id):

    if session.get("role") not in ["Admin", "Receptionist"]:
        return jsonify({"message": "You do not have permission"}), 403

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        data = request.get_json(silent=True) or {}

        name = data.get("name", "").strip()
        phone = data.get("phone", "").strip()

        if not name or not phone:
            return jsonify({
                "error": "Patient name and phone are required"
            }), 400

        cursor.execute("""
            UPDATE patients
            SET name = %s, phone = %s
            WHERE id = %s
        """, (name, phone, patient_id))

        connection.commit()

        if cursor.rowcount == 0:
            cursor.execute(
                "SELECT id FROM patients WHERE id = %s",
                (patient_id,)
            )
            if cursor.fetchone() is None:
                return jsonify({"error": "Patient not found"}), 404

        return jsonify({
            "message": "Patient updated successfully"
        })

    finally:
        cursor.close()
        connection.close()


# Delete a patient
@app.route("/api/patients/<int:patient_id>", methods=["DELETE"])
@login_required
def delete_patient(patient_id):

    if session.get("role") not in ["Admin", "Receptionist"]:
        return jsonify({"message": "You do not have permission"}), 403

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "DELETE FROM patients WHERE id = %s",
            (patient_id,)
        )
        connection.commit()

        if cursor.rowcount == 0:
            return jsonify({
                "error": "Patient not found"
            }), 404

        return jsonify({
            "message": "Patient deleted successfully"
        })

    finally:
        cursor.close()
        connection.close()

# Get and book appointments
@app.route("/api/appointments", methods=["GET", "POST"])
@login_required
def appointments():

    if request.method == "POST" and session.get("role") not in ["Admin", "Receptionist"]:
        return jsonify({
            "message": "You do not have permission"
        }), 403

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        if request.method == "GET":

            if session.get("role") == "Doctor":
                cursor.execute(
                    "SELECT doctor_id FROM users WHERE id = %s",
                    (session.get("user_id"),)
                )
                doctor = cursor.fetchone()

                if not doctor or not doctor[0]:
                    return jsonify({
                        "message": "Doctor account is not linked"
                    }), 403

                cursor.execute("""
                    SELECT id, patient_name, doctor_name,
                           appointment_date, appointment_time,
                           reason, status
                    FROM appointments
                    WHERE doctor_name = (
                        SELECT name FROM doctors WHERE id = %s
                    )
                    ORDER BY id DESC
                """, (doctor[0],))

            else:
                cursor.execute("""
                    SELECT id, patient_name, doctor_name,
                           appointment_date, appointment_time,
                           reason, status
                    FROM appointments
                    ORDER BY id DESC
                """)

            rows = cursor.fetchall()

            result = [
                {
                    "id": r[0],
                    "patient_name": r[1],
                    "doctor_name": r[2],
                    "appointment_date": str(r[3]),
                    "appointment_time": str(r[4]) if r[4] else None,
                    "reason": r[5],
                    "status": r[6]
                }
                for r in rows
            ]

            return jsonify(result), 200

        data = request.get_json(silent=True) or {}

        patient = data.get("patient_name")
        doctor = data.get("doctor_name")
        date = data.get("appointment_date")

        if not patient or not doctor or not date:
            return jsonify({
                "error": "Patient, doctor and date are required"
            }), 400

        cursor.execute("""
            INSERT INTO appointments
            (patient_name, doctor_name, appointment_date,
             appointment_time, reason)
            VALUES (%s, %s, %s, %s, %s)
        """, (
            patient,
            doctor,
            date,
            data.get("appointment_time") or None,
            data.get("reason")
        ))

        connection.commit()

        return jsonify({
            "message": "Appointment booked successfully",
            "id": cursor.lastrowid
        }), 201

    finally:
        cursor.close()
        connection.close()


# Update an appointment
@app.route("/api/appointments/<int:appointment_id>", methods=["PUT"])
@login_required
def update_appointment(appointment_id):

    if session.get("role") not in ["Admin", "Receptionist"]:
        return jsonify({
            "message": "You do not have permission"
        }), 403

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        data = request.get_json(silent=True) or {}

        patient = data.get("patient_name")
        doctor = data.get("doctor_name")
        date = data.get("appointment_date")
        time = data.get("appointment_time") or None
        reason = data.get("reason")

        if not patient or not doctor or not date:
            return jsonify({
                "error": "Patient, doctor and date are required"
            }), 400

        cursor.execute("""
            UPDATE appointments
            SET patient_name = %s,
                doctor_name = %s,
                appointment_date = %s,
                appointment_time = %s,
                reason = %s
            WHERE id = %s
        """, (patient, doctor, date, time, reason, appointment_id))

        connection.commit()

        if cursor.rowcount == 0:
            cursor.execute(
                "SELECT id FROM appointments WHERE id = %s",
                (appointment_id,)
            )
            if cursor.fetchone() is None:
                return jsonify({
                    "error": "Appointment not found"
                }), 404

        return jsonify({
            "message": "Appointment updated successfully"
        })

    finally:
        cursor.close()
        connection.close()


# Update appointment status
@app.route("/api/appointments/<int:appointment_id>/status", methods=["PUT"])
@login_required
def update_appointment_status(appointment_id):

    if session.get("role") not in ["Admin", "Receptionist"]:
        return jsonify({
            "message": "You do not have permission"
        }), 403

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        data = request.get_json(silent=True) or {}
        status = data.get("status")

        allowed_statuses = ["Booked", "Completed", "Cancelled"]

        if status not in allowed_statuses:
            return jsonify({
                "error": "Invalid appointment status"
            }), 400

        cursor.execute("""
            UPDATE appointments
            SET status = %s
            WHERE id = %s
        """, (status, appointment_id))

        connection.commit()

        if cursor.rowcount == 0:
            cursor.execute(
                "SELECT id FROM appointments WHERE id = %s",
                (appointment_id,)
            )

            if cursor.fetchone() is None:
                return jsonify({
                    "error": "Appointment not found"
                }), 404

        return jsonify({
            "message": "Appointment status updated successfully"
        })

    finally:
        cursor.close()
        connection.close()
# Delete an appointment
@app.route("/api/appointments/<int:appointment_id>", methods=["DELETE"])
@login_required
def delete_appointment(appointment_id):

    if session.get("role") not in ["Admin", "Receptionist"]:
        return jsonify({
            "message": "You do not have permission"
        }), 403

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "DELETE FROM appointments WHERE id = %s",
            (appointment_id,)
        )
        connection.commit()

        if cursor.rowcount == 0:
            return jsonify({
                "error": "Appointment not found"
            }), 404

        return jsonify({
            "message": "Appointment deleted successfully"
        })

    finally:
        cursor.close()
        connection.close()

if __name__ == "__main__":
    create_admin_account()
    app.run(debug=True)

