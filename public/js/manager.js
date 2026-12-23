document.addEventListener("DOMContentLoaded", loadOrders);

const orderStatuses = ["Новый", "В обработке", "Подтверждён", "Отменён"];

async function loadOrders() {
    const list = document.querySelector("#orders-list");
    const token = sessionStorage.getItem("token");
    const role = sessionStorage.getItem("role");

    if (!token || !["MANAGER", "ADMIN"].includes(role)) {
        list.textContent = "Доступ разрешён только менеджеру или администратору.";
        return;
    }

    try {
        const response = await fetch("/manager/bookings", {
            headers: { Authorization: `Bearer ${token}` }
        });
        const bookings = await response.json();
        if (!response.ok) throw new Error(bookings.error || "Не удалось загрузить заказы.");

        list.innerHTML = "";
        if (!bookings.length) {
            list.textContent = "Заказов пока нет.";
            return;
        }

        bookings.forEach(booking => {
            const card = document.createElement("article");
            card.className = "order-card";

            const title = document.createElement("h3");
            title.textContent = `Заказ №${booking.id}`;

            const guest = document.createElement("p");
            guest.textContent = `Клиент: ${booking.guest.fullName} (${booking.guest.email || "без email"})`;

            const date = document.createElement("p");
            date.textContent = `Дата: ${new Date(booking.bookingDate).toLocaleDateString("ru-RU")}`;

            const rooms = document.createElement("p");
            rooms.textContent = "Номера: " + booking.bookingRooms.map(item =>
                `${item.room.number} (${item.room.roomType.name})`
            ).join(", ");

            const status = document.createElement("p");
            status.textContent = `Текущий статус: ${booking.status}`;

            const select = document.createElement("select");
            orderStatuses.forEach(value => {
                const option = document.createElement("option");
                option.value = value;
                option.textContent = value;
                option.selected = value === booking.status;
                select.appendChild(option);
            });

            const save = document.createElement("button");
            save.className = "button";
            save.textContent = "Изменить статус";
            save.addEventListener("click", () => updateStatus(booking.id, select.value));

            card.append(title, guest, date, rooms, status, select, save);
            list.appendChild(card);
        });
    } catch (error) {
        list.textContent = error.message;
    }
}

async function updateStatus(id, status) {
    const token = sessionStorage.getItem("token");
    const response = await fetch(`/manager/bookings/${id}/status`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status })
    });
    const data = await response.json();

    const message = document.querySelector("#manager-message");
    message.textContent = response.ok ? "Статус заказа обновлён." : data.error;
    message.className = response.ok ? "form-message success" : "form-message error";

    if (response.ok) loadOrders();
}