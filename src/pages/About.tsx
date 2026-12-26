import { Link } from "react-router-dom";
import FlowHeader from "../components/FlowHeader";
import InfoSection from "../components/InfoSection";
import { supportEmail } from "../config";

// The band limits mirror bandForScore (worker/scoring.ts), the 60/40 split and
// the 65 cap mirror worker/foodScore.ts. Change them together.
const bands = [
  { range: "85–100", label: "Εξαιρετική", dot: "bg-emerald-500" },
  { range: "70–84", label: "Καλή", dot: "bg-green-500" },
  { range: "50–69", label: "Μέτρια", dot: "bg-amber-500" },
  { range: "30–49", label: "Χρειάζεται προσοχή", dot: "bg-orange-500" },
  { range: "0–29", label: "Πολλές επισημάνσεις", dot: "bg-red-500" },
];

const sources = [
  {
    href: "https://www.santepubliquefrance.fr/nutri-score",
    label: "Nutri-Score, Santé publique France",
    note: "ο αλγόριθμος για τα διατροφικά στοιχεία (έκδοση 2023)",
  },
  {
    href: "https://eur-lex.europa.eu/eli/reg/2011/1169/oj",
    label: "Κανονισμός (ΕΕ) 1169/2011",
    note: "τα 14 αλλεργιογόνα και η σειρά των συστατικών στην ετικέτα",
  },
  {
    href: "https://world.openfoodfacts.org",
    label: "Open Food Facts",
    note: "ανοιχτά στοιχεία προϊόντων και προσθέτων, άδεια ODbL",
  },
  {
    href: "https://world.openbeautyfacts.org",
    label: "Open Beauty Facts",
    note: "ανοιχτά στοιχεία καλλυντικών, άδεια ODbL",
  },
];

/** How the score is made, where its data comes from, and what it is not. */
export default function About() {
  return (
    <main className="bg-canvas px-4 text-ink">
      <FlowHeader
        title="Πώς βαθμολογούμε"
        subtitle="Σταθεροί κανόνες: ίδια ετικέτα, ίδια βαθμολογία."
      />

      <div className="mx-auto flex max-w-md flex-col gap-4 pb-6">
        <InfoSection title="Η κλίμακα">
          <ul className="!list-none !pl-0">
            {bands.map(({ range, label, dot }) => (
              <li key={range} className="flex items-center gap-3">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
                <span className="w-16 font-bold tabular-nums text-ink">{range}</span>
                {label}
              </li>
            ))}
          </ul>
        </InfoSection>

        <InfoSection title="Τρόφιμα και ποτά">
          <p>
            Το 60% της βαθμολογίας είναι τα διατροφικά στοιχεία, με τον
            αλγόριθμο Nutri-Score. Το 40% είναι τα συστατικά και τα πρόσθετα.
          </p>
          <p>
            Αν λείπει ο διατροφικός πίνακας, η βαθμολογία δεν ξεπερνά το 65.
            Στα αλκοολούχα αφαιρούνται επιπλέον βαθμοί ανάλογα με τον βαθμό
            αλκοόλ.
          </p>
        </InfoSection>

        <InfoSection title="Καλλυντικά">
          <p>
            Ξεκινάμε από το 100 και αφαιρούμε βαθμούς για συστατικά που έχουμε
            σημειώσει ότι θέλουν προσοχή. Η επιλογή τους και οι βαθμοί είναι
            δική μας εκτίμηση, όχι επίσημη κατάταξη.
          </p>
        </InfoSection>

        <InfoSection title="Αλλεργιογόνα">
          <p>
            Εμφανίζονται ως πληροφορία και δεν ρίχνουν τη βαθμολογία. Η
            ανάγνωση μιας φωτογραφίας μπορεί να κάνει λάθος:{" "}
            <strong className="text-ink">
              αν έχεις αλλεργία, διάβασε πάντα την ίδια τη συσκευασία.
            </strong>
          </p>
        </InfoSection>

        <InfoSection title="Πηγές">
          <ul>
            {sources.map(({ href, label, note }) => (
              <li key={href}>
                <a href={href} target="_blank" rel="noopener">
                  {label}
                </a>
                : {note}
              </li>
            ))}
          </ul>
          <p>
            Το GreenLens είναι ανεξάρτητο. Δεν συνδέεται με τους παραπάνω
            φορείς ούτε με τις εταιρείες των προϊόντων.
          </p>
        </InfoSection>

        <InfoSection title="Τι δεν είναι">
          <p>
            Η βαθμολογία είναι ενημερωτική. Δεν είναι ιατρική ή διατροφική
            συμβουλή. Για θέματα υγείας μίλησε με γιατρό ή διαιτολόγο.
          </p>
        </InfoSection>

        <InfoSection title="Επικοινωνία">
          <p>
            Για λάθη, ερωτήσεις ή προτάσεις:{" "}
            <a href={`mailto:${supportEmail}?subject=GreenLens`}>{supportEmail}</a>
          </p>
          <p>
            <Link to="/privacy">Πολιτική απορρήτου</Link>
          </p>
        </InfoSection>
      </div>
    </main>
  );
}
