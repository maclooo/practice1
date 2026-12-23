document.addEventListener("DOMContentLoaded", loadCart);

async function loadCart() {
    const content = document.querySelector("#cart-content");
    const token = sessionStorage.getItem("token");

    if (!token) {
        content.textContent = "Для просмотра корзины необходимо авторизоваться.";
        return;
    }

    try {
        const response = await fetch("/cart", {
            headers: { Authorization: `Bearer ${token}` }
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Не удалось загрузить корзину.");

        content.innerHTML = "";

        if (!data.rooms.length) {
            content.innerHTML = '<p>Корзина пуста.</p><a class="button" href="rooms.html">Выбрать номера</a>';
            return;
        }

        const date = document.createElement("p");
        date.textContent = `Дата бронирования: ${new Date(data.booking.bookingDate).toLocaleDateString("ru-RU")}`;
        content.appendChild(date);

        data.rooms.forEach(item => {
            const row = document.createElement("article");
            row.className = "order-card";

            const title = document.createElement("h3");
            title.textContent = `Номер ${item.room.number} — ${item.room.roomType.name}`;

            const price = document.createElement("p");
            price.textContent = `${Number(item.priceAtBooking).toLocaleString("ru-RU")} ₽ / ночь`;

            const remove = document.createElement("button");
            remove.className = "button button-secondary";
            remove.textContent = "Убрать";
            remove.addEventListener("click", () => removeRoom(item.id));

            row.append(title, price, remove);
            content.appendChild(row);
        });

        const total = document.createElement("h3");
        total.className = "cart-total";
        total.textContent = `Итого: ${Number(data.totalPrice).toLocaleString("ru-RU")} ₽ / ночь`;

        const checkout = document.createElement("button");
        checkout.className = "button";
        checkout.textContent = "Оформить заказ";
        checkout.addEventListener("click", checkoutCart);

        content.append(total, checkout);
    } catch (error) {
        content.textContent = error.message;
    }
}

async function removeRoom(id) {
    const token = sessionStorage.getItem("token");
    const response = await fetch(`/cart/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json();
    if (!response.ok) {
        alert(data.error || "Не удалось удалить номер.");
        return;
    }
    loadCart();
}

async function checkoutCart() {
    const token = sessionStorage.getItem("token");
    const response = await fetch("/cart/checkout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json();

    if (!response.ok) {
        alert(data.error || "Не удалось оформить заказ.");
        return;
    }

    alert("Заказ успешно оформлен!");
    loadCart();
}