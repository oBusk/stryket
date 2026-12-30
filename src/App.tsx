import "./App.css";
import { Router } from "./routes";
import { DefaultHead } from "./routes/PageHead";

export default function App() {
    return (
        <>
            <DefaultHead />
            <Router />
        </>
    );
}
