import { itemCount } from "./lib/cart";
import { useCart } from "./lib/useCart";
import { useDistrict } from "./lib/useDistrict";
import { useRoute } from "./lib/useRoute";
import { Cart } from "./components/Cart";
import { Checkout } from "./components/Checkout";
import { Confirmation } from "./components/Confirmation";
import { Shop } from "./components/Shop";

export function App() {
  const route = useRoute();
  const cart = useCart();
  const [district, setDistrict] = useDistrict();
  return (
    <>
      <header className="top">
        <a className="brand" href="#/">Neel Kumudini</a>
        <a href="#/cart" aria-label={`Your bag, ${itemCount(cart.lines)} items`}>Bag ({itemCount(cart.lines)})</a>
      </header>
      <main>
        {route.name === "shop" && <Shop onAdd={cart.add} />}
        {route.name === "cart" && <Cart lines={cart.lines} district={district} onDistrict={setDistrict} setQty={cart.setQty} remove={cart.remove} />}
        {route.name === "checkout" && (
          <Checkout lines={cart.lines} district={district} onDistrict={setDistrict} refresh={cart.refresh}
            onPlaced={(id) => { cart.clear(); location.hash = "#/order/" + id; }} />
        )}
        {route.name === "order" && <Confirmation id={route.id} />}
      </main>
    </>
  );
}
