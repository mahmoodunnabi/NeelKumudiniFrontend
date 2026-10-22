import { itemCount } from "./lib/cart";
import { useCart } from "./lib/useCart";
import { useDistrict } from "./lib/useDistrict";
import { useRoute } from "./lib/useRoute";
import { Cart } from "./components/Cart";
import { Checkout } from "./components/Checkout";
import { Confirmation } from "./components/Confirmation";
import { Shop } from "./components/Shop";
import { Account } from "./components/Account";
import { Forgot, Register, ResetPassword, SignIn } from "./components/AuthForms";
import { Mailbox } from "./components/Mailbox";
import { useAuth } from "./lib/useAuth";

export function App() {
  const route = useRoute();
  const cart = useCart();
  const [district, setDistrict] = useDistrict();
  const auth = useAuth();
  const signedIn = (next = "#/account") => () => { auth.refresh(); location.hash = next; };
  return (
    <>
      <header className="top">
        <a className="brand" href="#/">Neel Kumudini</a>
        <nav aria-label="Main">
          {auth.user ? <a href="#/account">Account</a> : <a href="#/login">Sign in</a>}
          <a href="#/cart" aria-label={`Your bag, ${itemCount(cart.lines)} items`}>Bag ({itemCount(cart.lines)})</a>
        </nav>
      </header>
      <main>
        {route.name === "shop" && <Shop onAdd={cart.add} />}
        {route.name === "cart" && <Cart lines={cart.lines} district={district} onDistrict={setDistrict} setQty={cart.setQty} remove={cart.remove} />}
        {route.name === "checkout" && (
          <Checkout email={auth.user ?? ""} lines={cart.lines} district={district} onDistrict={setDistrict} refresh={cart.refresh}
            onPlaced={(id) => { cart.clear(); location.hash = "#/order/" + id; }} />
        )}
        {route.name === "order" && <Confirmation id={route.id} />}
        {route.name === "login" && <SignIn onDone={signedIn()} />}
        {route.name === "register" && <Register onDone={signedIn()} />}
        {route.name === "forgot" && <Forgot />}
        {route.name === "reset" && <ResetPassword token={route.token} onDone={() => { auth.refresh(); location.hash = "#/login"; }} />}
        {route.name === "account" && (auth.user
          ? <Account email={auth.user} onSignOut={() => { auth.signOut(); location.hash = "#/"; }} />
          : <SignIn onDone={signedIn()} />)}
        {route.name === "mailbox" && <Mailbox />}
      </main>
      <footer className="foot"><a href="#/mailbox">Mailbox</a></footer>
    </>
  );
}
