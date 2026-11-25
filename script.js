
const navButtons = document.querySelectorAll("[data-page]");
const pages = document.querySelectorAll(".page");
const pageTitle = document.getElementById("page-title");

let patients = [];
let appointments = [];
let doctors = [];

const titles = {
    dashboard: "Dashboard",
    patients: "Patients",
    doctors: "Doctors",
    appointments: "Appointments",
    users: "User Management",
    "doctor-duty": "Doctor Duty Schedule",
    "appointment-requests": "Appointment Requests"
};

// Sidebar navigation
navButtons.forEach(function (button) {
    button.addEventListener("click", function () {
        const page = button.dataset.page;
        if (page === "doctor-duty") {
            loadDutyDoctors();
            loadDoctorDuty();
        }
        if (page === "appointment-requests") {
           loadAppointmentRequests();
        }
        if (page === "contact-messages") {
            loadContactMessages();
        }

        pages.forEach(function (section) {
            section.classList.toggle(
                "hidden",
                section.id !== page + "-page"
            );
        });

        document.querySelectorAll(".nav-btn").forEach(function (item) {
            item.classList.toggle("active", item === button);
        });

        pageTitle.textContent = titles[page] || "Dashboard";
        if (page === "users") {
    loadUsers();
}
    });
});

// Show patient list

function renderPatients() {
    const table = document.getElementById("patient-list");
    table.replaceChildren();

    if (patients.length === 0) {
        const row = table.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 3;
        cell.textContent = "No patients registered yet.";
        return;
    }

    patients.forEach(function (patient) {
        const row = table.insertRow();

        row.insertCell().textContent = patient.name;
        row.insertCell().textContent = patient.phone || "";

        const actionCell = row.insertCell();
        if (!["Admin", "Receptionist"].includes(window.currentUserRole)) {
    actionCell.textContent = "View Only";
    return;
    } 

        const editButton = document.createElement("button");
        editButton.textContent = "Edit";
        editButton.type = "button";

        editButton.addEventListener("click", function () {
            editPatient(patient);
        });

        actionCell.appendChild(editButton);

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.type = "button";
        deleteButton.style.marginLeft = "8px";

        deleteButton.addEventListener("click", function () {
            deletePatient(patient.id);
        });

        actionCell.appendChild(deleteButton);
    });
}


// Dashboard: Search and Filter Appointments
function renderRecentAppointments() {

    const table = document.getElementById("recent-appointments");

    const searchValue = document.getElementById("dashboard-search")
        .value.toLowerCase().trim();

    const dateValue = document.getElementById("dashboard-date-filter")
        .value;

    const statusValue = document.getElementById("dashboard-status-filter")
        .value;

    table.replaceChildren();

    // Sort appointments by latest date and time
    let filteredAppointments = [...appointments].sort(function (a, b) {
        const dateA = new Date(
            a.appointment_date + "T" + a.appointment_time
        );

        const dateB = new Date(
            b.appointment_date + "T" + b.appointment_time
        );

        return dateB - dateA;
    });

    // Search by patient or doctor
    filteredAppointments = filteredAppointments.filter(function (appointment) {

        const patientName = (appointment.patient_name || "").toLowerCase();
        const doctorName = (appointment.doctor_name || "").toLowerCase();

        return patientName.includes(searchValue) ||
               doctorName.includes(searchValue);
    });

    // Filter by date
    if (dateValue) {
        filteredAppointments = filteredAppointments.filter(function (appointment) {
            return appointment.appointment_date === dateValue;
        });
    }

    // Filter by status
    if (statusValue) {
        filteredAppointments = filteredAppointments.filter(function (appointment) {
            return (appointment.status || "Booked") === statusValue;
        });
    }

    // Show only latest 5 matching appointments
    filteredAppointments.slice(0, 5).forEach(function (appointment) {

        const row = table.insertRow();

       [
    appointment.patient_name,
    appointment.doctor_name,
    appointment.appointment_date,
    appointment.appointment_time,
    appointment.reason
].forEach(function (value) {
    row.insertCell().textContent = value || "-";
});

// Status Dropdown
const statusCell = row.insertCell();

if (window.currentUserRole === "Doctor") {
    statusCell.textContent = appointment.status || "Booked";
    return;
}

const statusSelect = document.createElement("select");

statusSelect.innerHTML = `
    <option value="Booked">Booked</option>
    <option value="Completed">Completed</option>
    <option value="Cancelled">Cancelled</option>
`;

statusSelect.value = appointment.status || "Booked";

statusSelect.addEventListener("change", async function () {
    try {
        const response = await fetch(
            `/api/appointments/${appointment.id}/status`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    status: statusSelect.value
                })
            }
        );

        if (!response.ok) {
            alert("Status update failed!");
            return;
        }

        appointment.status = statusSelect.value;

        updateDashboard();

        alert("Appointment status updated successfully!");
    } catch (error) {
        alert("Something went wrong!");
    }
});

statusCell.appendChild(statusSelect);

    });

    if (filteredAppointments.length === 0) {
        const row = table.insertRow();
        const cell = row.insertCell();

        cell.colSpan = 6;
        cell.textContent = "No matching appointments found.";
    }
}

function updateDashboard() {
    document.getElementById("patient-count").textContent =
        patients.length;

    document.getElementById("doctor-count").textContent =
        doctors.length;

    document.getElementById("appointment-count").textContent =
        appointments.length;
// Dashboard: Appointment Status Counts

const bookedAppointments = appointments.filter(function (appointment) {
    return (appointment.status || "Booked") === "Booked";
});

const completedAppointments = appointments.filter(function (appointment) {
    return appointment.status === "Completed";
});

const cancelledAppointments = appointments.filter(function (appointment) {
    return appointment.status === "Cancelled";
});

document.getElementById("booked-count").textContent =
    bookedAppointments.length;

document.getElementById("completed-count").textContent =
    completedAppointments.length;

document.getElementById("cancelled-count").textContent =
    cancelledAppointments.length;

   // Dashboard: Recent Appointments
renderRecentAppointments();
renderMonthlyReport();

    
    // Appointments page: Full Appointment List
    const appointmentTable =
        document.getElementById("appointment-list");

    if (appointmentTable) {
        appointmentTable.replaceChildren();

        if (appointments.length === 0) {
            const row = appointmentTable.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 7;
            cell.textContent = "No appointments yet.";
        } else {
            appointments.forEach(function (appointment) {
                const row = appointmentTable.insertRow();

               [
                    appointment.patient_name,
                    appointment.doctor_name,
                    appointment.appointment_date,
                    appointment.appointment_time,
                    appointment.reason,
                    appointment.status || "Booked"
                ].forEach(function (value) {
                    row.insertCell().textContent = value || "-";
                });

                const actionCell = row.insertCell();
                if (!["Admin", "Receptionist"].includes(window.currentUserRole)) {
                    actionCell.textContent = "View Only";
                    return;
                }
                const editButton = document.createElement("button");
                editButton.textContent = "Edit";
                editButton.type = "button";

                editButton.addEventListener("click", function () {
                    editAppointment(appointment);
                });

                actionCell.appendChild(editButton);

                const deleteButton = document.createElement("button");
                deleteButton.textContent = "Delete";
                deleteButton.type = "button";

                deleteButton.style.marginLeft = "8px";

                deleteButton.addEventListener("click", function () {
                    deleteAppointment(appointment.id);
                });

                actionCell.appendChild(deleteButton);
            });
        }
    }
}

// Dashboard Search and Filter Events

document.getElementById("dashboard-search").addEventListener(
    "input",
    renderRecentAppointments
);

document.getElementById("dashboard-date-filter").addEventListener(
    "change",
    renderRecentAppointments
);

document.getElementById("dashboard-status-filter").addEventListener(
    "change",
    renderRecentAppointments
);

let editingAppointmentId = null;

function editAppointment(appointment) {
    editingAppointmentId = appointment.id;

    document.getElementById("edit-patient").value =
        appointment.patient_name || "";

    document.getElementById("edit-doctor").value =
        appointment.doctor_name || "";

    document.getElementById("edit-date").value =
        appointment.appointment_date || "";

    document.getElementById("edit-time").value =
        (appointment.appointment_time || "").substring(0, 5);

    document.getElementById("edit-reason").value =
        appointment.reason || "";

    document.getElementById("edit-modal").hidden = false;
}

function closeEditModal() {
    document.getElementById("edit-modal").hidden = true;
    document.getElementById("edit-appointment-form").reset();
    editingAppointmentId = null;
}

document.getElementById("close-edit-modal").addEventListener(
    "click",
    closeEditModal
);

document.getElementById("cancel-edit").addEventListener(
    "click",
    closeEditModal
);

document.getElementById("edit-appointment-form").addEventListener(
    "submit",
    async function (event) {
        event.preventDefault();

        if (editingAppointmentId === null) return;

        const updatedAppointment = {
            patient_name: document.getElementById("edit-patient").value.trim(),
            doctor_name: document.getElementById("edit-doctor").value.trim(),
            appointment_date: document.getElementById("edit-date").value,
            appointment_time: document.getElementById("edit-time").value,
            reason: document.getElementById("edit-reason").value.trim()
        };

        try {
            const response = await fetch(
                `/api/appointments/${editingAppointmentId}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(updatedAppointment)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Appointment update failed.");
            }

            closeEditModal();
            alert("Appointment updated successfully!");
            await loadData();

        } catch (error) {
            alert(error.message || "Something went wrong.");
        }
    }
);
function renderMonthlyReport() {
    const report = document.getElementById("monthly-report");

    if (!report) return;

    report.replaceChildren();

    if (appointments.length === 0) {
        report.textContent = "No appointments available.";
        return;
    }

    const monthlyData = {};

    appointments.forEach(function (appointment) {
        const date = new Date(
            appointment.appointment_date + "T00:00:00"
        );

        if (isNaN(date.getTime())) return;

        const month = date.toLocaleString("en-US", {
            month: "long",
            year: "numeric"
        });

        monthlyData[month] = (monthlyData[month] || 0) + 1;
    });

    const table = document.createElement("table");

    const header = table.insertRow();

    ["Month", "Total Appointments"].forEach(function (text) {
        const th = document.createElement("th");
        th.textContent = text;
        header.appendChild(th);
    });

    Object.entries(monthlyData).forEach(function ([month, count]) {
        const row = table.insertRow();

        row.insertCell().textContent = month;
        row.insertCell().textContent = count;
    });

    report.appendChild(table);
}

async function deleteAppointment(id) {
    if (!confirm("Are you sure you want to delete this appointment?")) {
        return;
    }

    try {
        const response = await fetch(
            `/api/appointments/${id}`,
            { method: "DELETE" }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Delete failed");
        }

        alert("Appointment deleted successfully!");
        await loadData();

    } catch (error) {
        alert(error.message);
    }
}


// Edit patient
async function editPatient(patient) {
    const name = prompt("Patient name:", patient.name);
    if (name === null) return;

    const phone = prompt("Phone number:", patient.phone || "");
    if (phone === null) return;

    if (!name.trim() || !phone.trim()) {
        alert("Patient name and phone are required.");
        return;
    }

    try {
        const response = await fetch(
            `/api/patients/${patient.id}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: name.trim(),
                    phone: phone.trim()
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Update failed");
        }

        alert("Patient updated successfully!");
        await loadData();

    } catch (error) {
        alert(error.message);
    }
}


// Delete patient
async function deletePatient(id) {
    if (!confirm("Are you sure you want to delete this patient?")) {
        return;
    }

    try {
        const response = await fetch(
            `/api/patients/${id}`,
            { method: "DELETE" }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Delete failed");
        }

        alert("Patient deleted successfully!");
        await loadData();

    } catch (error) {
        alert(error.message);
    }
}

// Load saved data from MySQL through Flask API
async function loadData() {
    try {
        const [patientResponse, appointmentResponse] =
            await Promise.all([
                fetch("/api/patients"),
                fetch("/api/appointments")
            ]);

        if (!patientResponse.ok || !appointmentResponse.ok) {
            throw new Error("Could not load saved data");
        }

        patients = await patientResponse.json();
        appointments = await appointmentResponse.json();
        // Fill patient dropdown
const patientSelect = document.getElementById("appointment-patient");
patientSelect.replaceChildren();

const patientPlaceholder = document.createElement("option");
patientPlaceholder.value = "";
patientPlaceholder.textContent = "Select a patient";
patientSelect.appendChild(patientPlaceholder);

patients.forEach(function (patient) {
    const option = document.createElement("option");
    option.value = patient.name;
    option.textContent = patient.name;
    patientSelect.appendChild(option);
});

        renderPatients();
        updateDashboard();
    } catch (error) {
        console.error("Loading error:", error);
    }
}

// Register patient
document.getElementById("patient-form").addEventListener(
    "submit",
    async function (event) {
        event.preventDefault();

        const name = document.getElementById("patient-name")
            .value.trim();

        const phone = document.getElementById("patient-phone")
            .value.trim();

        const message = document.getElementById("patient-message");

        if (!name || !phone) {
            message.textContent = "Please enter patient name and phone.";
            return;
        }

        try {
            const response = await fetch("/api/patients", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ name, phone })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Could not register patient");
            }

            message.textContent = "Patient saved to database successfully!";

            event.target.reset();
            await loadData();
        } catch (error) {
            message.textContent = error.message;
        }
    }
);


 // Book appointment
document.getElementById("appointment-form").addEventListener(
    "submit",
    async function (event) {
        event.preventDefault();

        const patient = document.getElementById("appointment-patient").value;
        const doctor = document.getElementById("appointment-doctor").value;
        const date = document.getElementById("appointment-date").value;
        const time = document.getElementById("appointment-time").value;
        const reason = document.getElementById("appointment-reason").value.trim();

        const message = document.getElementById("appointment-message");

        if (!patient || !doctor || !date || !time) {
            message.textContent =
                "Please select patient, doctor, date and time.";
            return;
        }
    const today = new Date();
today.setHours(0, 0, 0, 0);

const selectedDate = new Date(date + "T00:00:00");

if (selectedDate < today) {
    message.textContent =
        "Past dates are not allowed for appointments.";
    return;
}
        try {
            const response = await fetch("/api/appointments", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    patient_name: patient,
                    doctor_name: doctor,
                    appointment_date: date,
                    appointment_time: time,
                    reason: reason
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Could not book appointment"
                );
            }

            message.textContent = "Appointment booked successfully!";

            event.target.reset();
            await loadData();

        } catch (error) {
            message.textContent = error.message;
        }
    }
);


// Check backend and database connection
async function checkBackend() {
    const status = document.getElementById("server-status");

    try {
        const response = await fetch("/api/health");
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Connection failed");
        }

        status.textContent = "Backend: " + data.status;
    } catch (error) {
        status.textContent = "Backend connection failed";
        console.error(error);
    }
}

// Start the application
loadData();
checkBackend();

 // Load doctors from the database
async function loadDoctors() {
    try {
        const response = await fetch("/api/doctors");

        if (!response.ok) {
            throw new Error("Could not load doctors");
        }

        doctors = await response.json();
        // Fill doctor dropdown
const doctorSelect = document.getElementById("appointment-doctor");
const userDoctorSelect = document.getElementById("user-doctor-id");

if (userDoctorSelect) {
    userDoctorSelect.replaceChildren();

    const userDoctorPlaceholder = document.createElement("option");
    userDoctorPlaceholder.value = "";
    userDoctorPlaceholder.textContent = "Select Doctor";
    userDoctorSelect.appendChild(userDoctorPlaceholder);

    doctors.forEach(function (doctor) {
        const option = document.createElement("option");
        option.value = doctor.id;
        option.textContent = doctor.name;
        userDoctorSelect.appendChild(option);
    });
}
doctorSelect.replaceChildren();

const doctorPlaceholder = document.createElement("option");
doctorPlaceholder.value = "";
doctorPlaceholder.textContent = "Select a doctor";
doctorSelect.appendChild(doctorPlaceholder);

doctors.forEach(function (doctor) {
    const option = document.createElement("option");
    option.value = doctor.name;
    option.textContent = doctor.name;
    doctorSelect.appendChild(option);
});

        const table = document.getElementById("doctor-list");
        table.replaceChildren();

        if (doctors.length === 0) {
            const row = table.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 3;
            cell.textContent = "No doctors registered yet.";
        } else {
            
doctors.forEach(function (doctor) {
    const row = table.insertRow();

    row.insertCell().textContent = doctor.name;
    row.insertCell().textContent =
        doctor.specialization || "";
    row.insertCell().textContent = doctor.phone || "";

    const actionCell = row.insertCell();

    if (window.currentUserRole !== "Admin") {
       actionCell.textContent = "View Only";
       return;
    }

    const editButton = document.createElement("button");
    editButton.textContent = "Edit";
    editButton.type = "button";

    editButton.addEventListener("click", function () {
        editDoctor(doctor);
    });

    actionCell.appendChild(editButton);

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.type = "button";
    deleteButton.style.marginLeft = "8px";

    deleteButton.addEventListener("click", function () {
        deleteDoctor(doctor.id);
    });

    actionCell.appendChild(deleteButton);
});

        }

        updateDashboard();
    } catch (error) {
        console.error("Doctor loading error:", error);
    }
}

// Edit doctor
async function editDoctor(doctor) {
    const name = prompt("Doctor name:", doctor.name);
    if (name === null) return;

    const specialization = prompt(
        "Specialization:", doctor.specialization || ""
    );
    if (specialization === null) return;

    const phone = prompt("Phone number:", doctor.phone || "");
    if (phone === null) return;

    if (!name.trim() || !specialization.trim() || !phone.trim()) {
        alert("Please fill in all doctor details.");
        return;
    }

    try {
        const response = await fetch(
            `/api/doctors/${doctor.id}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: name.trim(),
                    specialization: specialization.trim(),
                    phone: phone.trim()
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Update failed");
        }

        alert("Doctor updated successfully!");
        await loadDoctors();

    } catch (error) {
        alert(error.message);
    }
}


// Delete doctor
async function deleteDoctor(id) {
    if (!confirm("Are you sure you want to delete this doctor?")) {
        return;
    }

    try {
        const response = await fetch(
            `/api/doctors/${id}`,
            { method: "DELETE" }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Delete failed");
        }

        alert("Doctor deleted successfully!");
        await loadDoctors();

    } catch (error) {
        alert(error.message);
    }
}

// Register a doctor
document.getElementById("doctor-form").addEventListener(
    "submit",
    async function (event) {
        event.preventDefault();

        const name = document.getElementById("doctor-name")
            .value.trim();

        const specialization =
            document.getElementById("doctor-specialization")
                .value.trim();

        const phone = document.getElementById("doctor-phone")
            .value.trim();

        const message = document.getElementById("doctor-message");

         
         if (!name || !specialization || !phone) {
            message.textContent =
            "Please fill in all doctor details.";
        return;
}


        try {
            const response = await fetch("/api/doctors", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: name,
                    specialization: specialization,
                    phone: phone
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Could not register doctor");
            }

            message.textContent =
                "Doctor registered successfully!";

            event.target.reset();
            await loadDoctors();
        } catch (error) {
            message.textContent = error.message;
        }
    }
);

// Load doctors when the page starts
loadDoctors();
const logoutButton = document.getElementById("logout-btn");

if (logoutButton) {
    logoutButton.addEventListener("click", async function () {
        try {
            const response = await fetch("/api/logout", {
                method: "POST"
            });

            if (response.ok) {
                window.location.href = "/static/login.html";
            }
        } catch (error) {
            alert("Logout failed. Please try again.");
        }
    });
}
// Show Doctor Dropdown based on selected role
const userRoleSelect = document.getElementById("user-role");
const doctorSelectContainer = document.getElementById("doctor-select-container");

if (userRoleSelect && doctorSelectContainer) {
    userRoleSelect.addEventListener("change", function () {

        if (userRoleSelect.value === "Doctor") {
            doctorSelectContainer.classList.remove("hidden");
        } else {
            doctorSelectContainer.classList.add("hidden");
        }

    });
}
// Create New User
const userForm = document.getElementById("user-form");

if (userForm) {
    userForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const fullName = document.getElementById("user-full-name").value;
        const username = document.getElementById("user-username").value;
        const password = document.getElementById("user-password").value;
        const role = document.getElementById("user-role").value;
        const doctorId = document.getElementById("user-doctor-id").value;

        const userData = {
            full_name: fullName,
            username: username,
            password: password,
            role: role,
            doctor_id: role === "Doctor" ? doctorId : null
        };

        try {
            const response = await fetch("/api/users", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(userData)
            });

            const result = await response.json();

            const message = document.getElementById("user-message");
            message.textContent = result.message;

            if (response.ok) {
                userForm.reset();
                doctorSelectContainer.classList.add("hidden");
                loadUsers();
            }

        } catch (error) {
            console.error("User creation error:", error);
        }
    });
}
// Load Users
async function loadUsers() {
    try {
        const response = await fetch("/api/users");

        if (!response.ok) {
            throw new Error("Could not load users");
        }

        const users = await response.json();

        const table = document.getElementById("user-list");
        table.replaceChildren();

        if (users.length === 0) {
            const row = table.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 5;
            cell.textContent = "No users found.";
            return;
        }

        users.forEach(function (user) {
            const row = table.insertRow();

            row.insertCell().textContent = user.id;
            row.insertCell().textContent = user.full_name;
            row.insertCell().textContent = user.username;
            row.insertCell().textContent = user.role;

            const actionCell = row.insertCell();
            if (window.currentUserRole !== "Admin") {
                actionCell.textContent = "View Only";
                return;
            }

            const editButton = document.createElement("button");
            editButton.textContent = "Edit";
            editButton.type = "button";

            editButton.addEventListener("click", function () {
                editUser(user);
            });

            actionCell.appendChild(editButton);

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";
            deleteButton.type = "button";
            deleteButton.style.marginLeft = "8px";

            deleteButton.addEventListener("click", function () {
                deleteUser(user.id);
            });

            actionCell.appendChild(deleteButton);
        });

    } catch (error) {
        console.error("User loading error:", error);
    }
}
// Edit User
async function editUser(user) {

    const fullName = prompt("Enter Full Name:", user.full_name);
    if (fullName === null) return;

    const username = prompt("Enter Username:", user.username);
    if (username === null) return;

    const role = prompt(
        "Enter Role (Admin, Doctor, Receptionist):",
        user.role
    );
    if (role === null) return;

    const password = prompt("Enter New Password (Leave empty to keep old password):");
    if (password === null) return;

    const doctorId = user.doctor_id || "";

    const userData = {
        full_name: fullName,
        username: username,
        role: role,
        password: password,
        doctor_id: role === "Doctor" ? doctorId : null
    };

    try {
        const response = await fetch(`/api/users/${user.id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(userData)
        });

        const result = await response.json();

        alert(result.message);

        if (response.ok) {
            loadUsers();
        }

    } catch (error) {
        console.error("User update error:", error);
    }
}
// Delete User
async function deleteUser(userId) {

    const confirmDelete = confirm(
        "Are you sure you want to delete this user?"
    );

    if (!confirmDelete) return;

    try {
        const response = await fetch(`/api/users/${userId}`, {
            method: "DELETE"
        });

        const result = await response.json();

        alert(result.message);

        if (response.ok) {
            loadUsers();
        }

    } catch (error) {
        console.error("User deletion error:", error);
    }
}
// Control Sidebar Menu Based on User Role
async function applyRolePermissions() {
    try {
        const response = await fetch("/api/me");

        if (!response.ok) {
            window.location.href = "/static/login.html";
            return;
        }

        const user = await response.json();

        window.currentUserRole = user.role;

        document.querySelectorAll(".nav-btn[data-roles]").forEach(function (button) {
            const allowedRoles = button.dataset.roles.split(",");

            if (!allowedRoles.includes(user.role)) {
                button.style.display = "none";
            } else {
                button.style.display = "";
            }
        });

                document.querySelectorAll("form[data-roles]").forEach(function (form) {
            const allowedRoles = form.dataset.roles.split(",");

            if (!allowedRoles.includes(user.role)) {
                form.style.display = "none";
            } else {
                form.style.display = "";
            }
        });

    } catch (error) {
        console.error("Role permission error:", error);
    }
}

applyRolePermissions();

// Load doctors into Duty Schedule dropdown
async function loadDutyDoctors() {
    const doctorSelect = document.getElementById("duty-doctor");

    try {
        const response = await fetch("/api/doctors");

        if (!response.ok) {
            throw new Error("Failed to load doctors");
        }

        const doctors = await response.json();

        doctorSelect.innerHTML =
            '<option value="">Select Doctor</option>';

        doctors.forEach(function (doctor) {
            const option = document.createElement("option");

            option.value = doctor.id;
            option.textContent =
                doctor.name + " - " + doctor.specialization;

            doctorSelect.appendChild(option);
        });

    } catch (error) {
        console.error("Duty doctor loading error:", error);
    }
}
// Load all doctor duty schedules
async function loadDoctorDuty() {
    const dutyList = document.getElementById("duty-list");

    try {
        const response = await fetch("/api/doctor-duty");

        if (!response.ok) {
            throw new Error("Failed to load duty schedules");
        }

        const duties = await response.json();

        dutyList.innerHTML = "";

        if (duties.length === 0) {
            dutyList.innerHTML =
                '<tr><td colspan="6">No duty schedules found.</td></tr>';
            return;
        }

        duties.forEach(function (duty) {
            const row = document.createElement("tr");

            row.insertCell().textContent = duty.id;
            row.insertCell().textContent = duty.doctor_name;
            row.insertCell().textContent = duty.specialization;
            row.insertCell().textContent = duty.duty_date;
            row.insertCell().textContent = duty.duty_status;

            const actions = row.insertCell();

            const statusButton = document.createElement("button");
            statusButton.textContent = "Change Status";
            statusButton.onclick = function () {
                updateDutyStatus(duty.id, duty.duty_status);
            };

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";
            deleteButton.onclick = function () {
                deleteDoctorDuty(duty.id);
            };

            actions.appendChild(statusButton);
            actions.appendChild(deleteButton);

            dutyList.appendChild(row);
        });

    } catch (error) {
        dutyList.innerHTML =
            '<tr><td colspan="6">Unable to load duty schedules.</td></tr>';
        console.error("Duty loading error:", error);
    }
}

// Add doctor duty schedule
document.getElementById("doctor-duty-form").addEventListener(
    "submit",
    async function (event) {
        event.preventDefault();

        const data = {
            doctor_id: document.getElementById("duty-doctor").value,
            duty_date: document.getElementById("duty-date").value,
            duty_status: document.getElementById("duty-status").value
        };

        try {
            const response = await fetch("/api/doctor-duty", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            document.getElementById("duty-message").textContent =
                result.message;

            if (response.ok) {
                document.getElementById("doctor-duty-form").reset();
                loadDoctorDuty();
            }

        } catch (error) {
            document.getElementById("duty-message").textContent =
                "Unable to add duty schedule.";
            console.error(error);
        }
    }
);
// Update doctor duty status
async function updateDutyStatus(dutyId, currentStatus) {

    const newStatus =
        currentStatus === "On Duty" ? "Off Duty" : "On Duty";

    const confirmed = confirm(
        "Change duty status to " + newStatus + "?"
    );

    if (!confirmed) return;

    try {
        const response = await fetch(
            `/api/doctor-duty/${dutyId}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    duty_status: newStatus
                })
            }
        );

        const result = await response.json();

        alert(result.message);

        if (response.ok) {
            loadDoctorDuty();
        }

    } catch (error) {
        console.error("Duty update error:", error);
        alert("Unable to update duty status.");
    }
}


// Delete doctor duty schedule
async function deleteDoctorDuty(dutyId) {

    const confirmed = confirm(
        "Are you sure you want to delete this duty schedule?"
    );

    if (!confirmed) return;

    try {
        const response = await fetch(
            `/api/doctor-duty/${dutyId}`,
            {
                method: "DELETE"
            }
        );

        const result = await response.json();

        alert(result.message);

        if (response.ok) {
            loadDoctorDuty();
        }

    } catch (error) {
        console.error("Duty delete error:", error);
        alert("Unable to delete duty schedule.");
    }
}
// Load Appointment Requests
async function loadAppointmentRequests() {
    const requestList = document.getElementById(
        "appointment-request-list"
    );

    try {
        const response = await fetch("/api/appointment-requests");

        if (!response.ok) {
            throw new Error("Failed to load appointment requests");
        }

        const requests = await response.json();

        requestList.innerHTML = "";

        if (requests.length === 0) {
            requestList.innerHTML =
                '<tr><td colspan="7">No appointment requests found.</td></tr>';
            return;
        }

        requests.forEach(function (item) {
            const row = document.createElement("tr");

            row.insertCell().textContent = item.id;
            row.insertCell().textContent = item.patient_name;
            row.insertCell().textContent = item.patient_phone;
            row.insertCell().textContent =
                item.doctor_name || "Not selected";
            row.insertCell().textContent = item.preferred_date;
            row.insertCell().textContent = item.status;

            const actions = row.insertCell();

            const statusSelect = document.createElement("select");

            ["Pending", "Contacted", "Confirmed", "Rejected"].forEach(
                function (status) {
                    const option = document.createElement("option");
                    option.value = status;
                    option.textContent = status;
                    statusSelect.appendChild(option);
                }
            );

            statusSelect.value = item.status;

            statusSelect.addEventListener("change", function () {
                updateAppointmentRequestStatus(
                    item.id,
                    statusSelect.value
                );
            });

            actions.appendChild(statusSelect);
            // Confirm Appointment Button
            if (item.status !== "Confirmed" && item.status !== "Rejected") {

                const confirmButton = document.createElement("button");
                confirmButton.textContent = "Confirm Appointment";

                confirmButton.onclick = function () {
                confirmAppointmentRequest(item.id);
            };

            actions.appendChild(confirmButton);
        }
            requestList.appendChild(row);
        });

    } catch (error) {
        requestList.innerHTML =
            '<tr><td colspan="7">Unable to load appointment requests.</td></tr>';

        console.error("Appointment request loading error:", error);
    }
}
// Update Appointment Request Status
async function updateAppointmentRequestStatus(requestId, newStatus) {

    try {
        const response = await fetch(
            `/api/appointment-requests/${requestId}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    status: newStatus
                })
            }
        );

        const result = await response.json();

        alert(result.message);

        if (response.ok) {
            loadAppointmentRequests();
        }

    } catch (error) {
        console.error("Status update error:", error);
        alert("Unable to update appointment request status.");
    }
}
// Confirm Appointment Request
async function confirmAppointmentRequest(requestId) {

    const appointmentTime = prompt(
        "Enter confirmed appointment time (HH:MM), e.g. 10:30"
    );

    if (!appointmentTime) {
        return;
    }

    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(appointmentTime)) {
        alert("Please enter time in HH:MM format.");
        return;
    }

    const confirmed = confirm(
        "Confirm this appointment at " + appointmentTime + "?"
    );

    if (!confirmed) return;

    try {
        const response = await fetch(
            `/api/appointment-requests/${requestId}/confirm`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    appointment_time: appointmentTime
                })
            }
        );

        const result = await response.json();

        alert(result.message);

        if (response.ok) {
            loadAppointmentRequests();
        }

    } catch (error) {
        console.error("Appointment confirmation error:", error);
        alert("Unable to confirm appointment.");
    }
}

// Load Contact Messages with Search & Date Filter
async function loadContactMessages() {

    const messageList = document.getElementById("contact-message-list");

    const searchInput = document.getElementById("contact-message-search");
    const dateInput = document.getElementById("contact-message-date");
    const resetButton = document.getElementById("contact-message-reset");

    messageList.innerHTML = `
        <tr>
            <td colspan="7">Loading messages...</td>
        </tr>
    `;

    try {

        const response = await fetch("/api/contact-messages");

        if (!response.ok) {
            throw new Error("Unable to load contact messages.");
        }

        const messages = await response.json();

        // Display Messages
        function displayMessages() {

            const searchText = searchInput.value.trim().toLowerCase();
            const selectedDate = dateInput.value;

            const filteredMessages = messages.filter(function (item) {

                const matchesSearch =
                    String(item.name || "").toLowerCase().includes(searchText) ||
                    String(item.email || "").toLowerCase().includes(searchText) ||
                    String(item.subject || "").toLowerCase().includes(searchText);

                const messageDate = String(item.created_at || "").slice(0, 10);

                const matchesDate =
                    !selectedDate || messageDate === selectedDate;

                return matchesSearch && matchesDate;

            });

            if (filteredMessages.length === 0) {

                messageList.innerHTML = `
                    <tr>
                        <td colspan="7">No matching messages found.</td>
                    </tr>
                `;

                return;
            }

            messageList.innerHTML = "";

            filteredMessages.forEach(function (item) {

                const row = document.createElement("tr");

                [
                    item.id,
                    item.name,
                    item.email,
                    item.subject,
                    item.message,
                    item.created_at
                ].forEach(function (value) {

                    const cell = document.createElement("td");
                    cell.textContent = value ?? "";
                    row.appendChild(cell);

                });

                // Actions Column
                const actionCell = document.createElement("td");

                // View Button
                const viewButton = document.createElement("button");
                viewButton.textContent = "View";
                viewButton.className = "nav-btn";

                viewButton.addEventListener("click", function () {

                    alert(
                        "Name: " + item.name +
                        "\nEmail: " + item.email +
                        "\nSubject: " + item.subject +
                        "\nMessage: " + item.message +
                        "\nDate: " + item.created_at
                    );

                });

                // Delete Button
                const deleteButton = document.createElement("button");
                deleteButton.textContent = "Delete";
                deleteButton.className = "nav-btn";

                deleteButton.addEventListener("click", async function () {

                    const confirmDelete = confirm(
                        "Are you sure you want to delete this message?"
                    );

                    if (!confirmDelete) {
                        return;
                    }

                    try {

                        const deleteResponse = await fetch(
                            "/api/contact-messages/" + item.id,
                            {
                                method: "DELETE"
                            }
                        );

                        const result = await deleteResponse.json();

                        if (deleteResponse.ok) {

                            alert(result.message);
                            loadContactMessages();

                        } else {

                            alert(result.message || "Unable to delete message.");

                        }

                    } catch (error) {

                        alert("Server connection failed.");

                    }

                });

                actionCell.appendChild(viewButton);
                actionCell.appendChild(deleteButton);

                row.appendChild(actionCell);
                messageList.appendChild(row);

            });

        }

        // Search Event
        searchInput.oninput = displayMessages;

        // Date Filter Event
        dateInput.onchange = displayMessages;

        // Reset Button
        resetButton.onclick = function () {

            searchInput.value = "";
            dateInput.value = "";

            displayMessages();

        };

        // Initial Display
        displayMessages();

    } catch (error) {

        console.error("Contact Messages Error:", error);

        messageList.innerHTML = `
            <tr>
                <td colspan="7">Unable to load messages.</td>
            </tr>
        `;

    }
}
