import FlowHeader from "../components/FlowHeader";
import InfoSection from "../components/InfoSection";
import { supportEmail } from "../config";

/**
 * What happens to a scan, in plain words. It describes the code as it is:
 * storage in worker/index.ts (storeScanPhoto, ocrLog), readers in azureOcr.ts
 * and identify.ts. Whoever changes one of those changes this page too.
 */
export default function Privacy() {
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
              Οι φωτογραφίες συσκευασίας στέλνονται σε εμάς και γίνονται μέρος
              του κοινού καταλόγου.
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
              Η μπροστινή όψη αναγνωρίζεται με μοντέλα AI της Cloudflare.
            </li>
            <li>
              Η φωτογραφία, το κείμενο και το αποτέλεσμα αποθηκεύονται στη
              Cloudflare με βάση το barcode, όχι με βάση εσένα.
            </li>
            <li>
              Όποιος σαρώσει το ίδιο προϊόν μπορεί να δει τη φωτογραφία και το
              αποτέλεσμα.
            </li>
          </ul>
          <p>
            Φωτογράφιζε μόνο τη συσκευασία. Μην περιλαμβάνεις πρόσωπα ή
            προσωπικά έγγραφα.
          </p>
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
            Το ιστορικό το σβήνεις μόνος σου από την οθόνη «Ιστορικό». Για να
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
