document.addEventListener("DOMContentLoaded", () => {
    const role = sessionStorage.getItem("role");
    if (!sessionStorage.getItem("token") || role !== "ADMIN") {
        document.querySelector("#admin-message").textContent = "Доступ разрешён только администратору.";
        document.querySelector("#add-room-form").hidden = true;
        return;
    }

    loadRoomTypes();
    loadAdminRooms();
    document.querySelector("#add-room-form").addEventListener("submit", addRoom);
});

async function loadRoomTypes() {
    const response = await fetch("/room-types");
    const types = await response.json();
    const select = document.querySelector("#new-room-type");
    select.innerHTML = "";

    types.forEach(type => {
        const option = document.createElement("option");
        option.value = type.id;
        option.textContent = `${type.name} — ${Number(type.pricePerNight).toLocaleString("ru-RU")} ₽`;
        select.appendChild(option);
    });
}

async function loadAdminRooms() {
    const list = document.querySelector("#admin-rooms-list");
    const response = await fetch("/rooms");
    const rooms = await response.json();
    list.innerHTML = "";

    rooms.forEach(room => {
        const card = document.createElement("article");
        card.className = "order-card";

        const title = document.createElement("h3");
        title.textContent = `Номер ${room.number}`;

        const type = document.createElement("p");
        type.textContent = `${room.roomType.name} — ${Number(room.roomType.pricePerNight).toLocaleString("ru-RU")} ₽ / ночь`;

        const edit = document.createElement("button");
        edit.className = "button";
        edit.textContent = "Изменить";
        edit.addEventListener("click", () => editRoom(room));

        card.append(title, type, edit);
        list.appendChild(card);
    });

    if (!rooms.length) list.textContent = "Номера пока отсутствуют.";
}

async function addRoom(event) {
    event.preventDefault();
    const token = sessionStorage.getItem("token");
    const number = document.querySelector("#new-room-number").value.trim();
    const roomTypeId = document.querySelector("#new-room-type").value;

    const response = await fetch("/rooms", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ number, roomTypeId })
    });
    const data = await response.json();
    showAdminMessage(response.ok ? "Номер добавлен." : data.error, response.ok);

    if (response.ok) {
        event.target.reset();
        loadAdminRooms();
    }
}

async function editRoom(room) {
    const number = prompt("Новый номер комнаты:", room.number);
    if (number === null || !number.trim()) return;

    const typeId = prompt("ID типа номера:", room.roomTypeId);
    if (typeId === null || !typeId.trim()) return;

    const response = await fetch(`/rooms/${room.id}`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sessionStorage.getItem("token")}`
        },
        body: JSON.stringify({ number: number.trim(), roomTypeId: Number(typeId) })
    });
    const data = await response.json();
    showAdminMessage(response.ok ? "Номер обновлён." : data.error, response.ok);

    if (response.ok) loadAdminRooms();
}

function showAdminMessage(message, success) {
    const element = document.querySelector("#admin-message");
    element.textContent = message;
    element.className = success ? "form-message success" : "form-message error";
}