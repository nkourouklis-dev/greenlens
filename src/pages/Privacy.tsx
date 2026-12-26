import { useState } from "react";
import { hasPhotoConsent, revokePhotoConsent } from "../services/photoConsent";
import FlowHeader from "../components/FlowHeader";
import InfoSection from "../components/InfoSection";
import { supportEmail } from "../config";

export default function Privacy() {
  const [consented, setConsented] = useState(hasPhotoConsent);
  const [failed, setFailed] = useState(false);
  return (
    <main className="bg-canvas px-4 text-ink">
      <FlowHeader
        title="Απόρρητο"
        subtitle="Χωρίς λογαριασμό, χωρίς διαφημίσεις, χωρίς παρακολούθηση."
      />

      <div className="mx-auto flex max-w-md flex-col gap-4 pb-6">
        <InfoSection title="Με λίγα λόγια">
          <ul>
            <li>Δεν ζητάμε όνομα, email ή τηλέφωνο.</li>
            <li>Το ιστορικό σου μένει μόνο στη συσκευή σου.</li>
            <li>
              Οι νέες φωτογραφίες σου αποστέλλονται για ανάλυση και δεν δημοσιεύονται στον κατάλογο.
            </li>
          </ul>
        </InfoSection>

        <InfoSection title="Όταν σαρώνεις barcode">
          <p>
            Στέλνουμε τον αριθμό στον διακομιστή μας για να βρούμε το προϊόν.
            Αν δεν το έχουμε, το αναζητά ο διακομιστής μας στο Open Food Facts
            ή στο Open Beauty Facts. Η εικόνα της κάμερας δεν στέλνεται πουθενά
            όσο ψάχνει για barcode.
          </p>
        </InfoSection>

        <InfoSection title="Όταν βγάζεις φωτογραφία">
          <ul>
            <li>
              Το κείμενο της ετικέτας διαβάζεται από το Microsoft Azure AI
              Vision (κέντρο δεδομένων στη Σουηδία).
            </li>
            <li>
              Η Cloudflare AI αναγνωρίζει την μπροστινή όψη και μπορεί να επεξεργαστεί το κείμενο και τη φωτογραφία του διατροφικού πίνακα όταν η πρώτη ανάγνωση αποτύχει.
            </li>
            <li>
              Το GreenLens δεν κρατά τις νέες φωτογραφίες των χρηστών στην αποθήκη του καταλόγου. Η εφαρμογή κρατά αντίγραφα στη συσκευή μαζί με το ιστορικό. Σβήνονται από το Ιστορικό.
            </li>
          </ul>
          <p>
            Φωτογράφιζε μόνο τη συσκευασία. Μην περιλαμβάνεις πρόσωπα ή
            προσωπικά έγγραφα.
          </p>
        </InfoSection>

        <InfoSection title="Άδεια αποστολής φωτογραφιών">
          <p role="status">{consented ? "Έχεις επιτρέψει την επεξεργασία φωτογραφιών σε αυτή τη συσκευή." : "Θα ζητήσουμε άδεια πριν από την επόμενη φωτογραφία."}</p>
          {consented && <button type="button" className="mt-2 min-h-11 rounded-xl border border-line px-4 font-semibold text-ink" onClick={() => {
            const ok = revokePhotoConsent();
            setFailed(!ok);
            if (ok) setConsented(false);
          }}>Ανάκληση άδειας</button>}
          {failed && <p role="alert">Η αλλαγή δεν αποθηκεύτηκε. Έλεγξε τις ρυθμίσεις αποθήκευσης.</p>}
        </InfoSection>
        <InfoSection title="Αναφορά λάθους">
          <p>Αν αναφέρεις λάθος, κρατάμε το barcode, την αιτία, τον βαθμό, την έκδοση της μεθόδου και την ώρα μέχρι να κλείσει η αναφορά. Δεν επισυνάπτεται φωτογραφία.</p>
        </InfoSection>
        <InfoSection title="Τεχνικά αρχεία">
          <p>
            Ο διακομιστής κρατά τεχνικές εγγραφές (ώρα, barcode, σφάλματα) για
            να διορθώνουμε προβλήματα. Η Cloudflare, που φιλοξενεί την
            υπηρεσία, επεξεργάζεται τη διεύθυνση IP για να τη μεταφέρει και να
            την προστατεύσει.
          </p>
        </InfoSection>

        <InfoSection title="Διαγραφή και δικαιώματα">
          <p>
            Το ιστορικό το σβήνεις μόνος σου από την οθόνη «Ιστορικό». Στην εφαρμογή για κινητά μένει μόνο σε αυτή τη συσκευή, δεν μπαίνει σε αντίγραφο ασφαλείας cloud και σβήνεται μαζί με την εφαρμογή. Για να
            αφαιρεθεί μια φωτογραφία από τον κατάλογο ή για οποιοδήποτε αίτημα
            για τα δεδομένα σου, γράψε στο{" "}
            <a href={`mailto:${supportEmail}?subject=GreenLens: απόρρητο`}>
              {supportEmail}
            </a>{" "}
            με το barcode του προϊόντος. Έχεις επίσης δικαίωμα καταγγελίας στην{" "}
            <a href="https://www.dpa.gr" target="_blank" rel="noopener">
              Αρχή Προστασίας Δεδομένων
            </a>
            .
          </p>
          <p>Υπεύθυνος: Stoa Ops, stoaops.com.</p>
        </InfoSection>

        <p className="px-1 text-xs text-ink-faint">
          Τελευταία ενημέρωση: 26 Δεκεμβρίου 2026
        </p>
      </div>
    </main>
  );
}
