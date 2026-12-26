import { Link } from "react-router-dom";
import FlowHeader from "../components/FlowHeader";
import InfoSection from "../components/InfoSection";
import { supportEmail } from "../config";

import { scoreScale } from "../../worker/scoringVersion";
import { scoreBandMeta } from "../utils/scoreBand";

const bands = scoreScale.map(({ minimum, band }, i) => ({
  range: minimum + "–" + (i ? scoreScale[i - 1].minimum - 1 : 100),
  label: scoreBandMeta[band].label,
  dot: scoreBandMeta[band].dotClass,
}));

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
        subtitle="Τι μετράμε και πότε λείπουν στοιχεία."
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
            Όταν έχουμε πλήρη στοιχεία, τα διατροφικά δεδομένα μετρούν 60% και τα συστατικά μαζί με τα πρόσθετα 40%. Η κλάση A του Nutri-Score αντιστοιχεί σε 92, η B σε 77, η C σε 60, η D σε 40 και η E σε 15. Έτσι ο συνδυασμός φτάνει έως 95/100.
          </p>
          <p>
            Στη δική μας εκτίμηση, τα σάκχαρα που υπολογίζουμε ότι προέρχονται από ολόκληρα φρούτα μετρούν στο μισό. Η προσαρμογή αυτή δεν αλλάζει το επίσημο Nutri-Score.
          </p>
          <p>
            Με μόνο διατροφικό πίνακα μετρά η διατροφική κλάση. Με μόνο συστατικά το όριο είναι 65, με εξαίρεση το σκέτο νερό.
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

        <InfoSection title="Πότε δεν δίνουμε βαθμό">
          <p>Δεν βαθμολογούμε χημικές αναλύσεις ή είδη εκτός τροφίμων και καλλυντικών. Όταν τα στοιχεία δεν επαρκούν ή χρειάζονται επανέλεγχο, εξηγούμε τι λείπει.</p>
        </InfoSection>

        <InfoSection title="Αλλεργιογόνα">
          <p>Τα πιθανά ίχνη εμφανίζονται χωριστά από τα συστατικά. Η απουσία προειδοποίησης δεν εγγυάται απουσία αλλεργιογόνων.</p>
          <p>
            Τα τροφικά αλλεργιογόνα επισημαίνονται χωρίς ποινή. Στα καλλυντικά, ορισμένες αρωματικές ουσίες επηρεάζουν τον βαθμό ως ομάδα. Η
            ανάγνωση της φωτογραφίας μπορεί να έχει λάθη.{" "}
            <strong className="text-ink">
              Αν έχεις αλλεργία, διάβασε πάντα την ίδια τη συσκευασία.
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
