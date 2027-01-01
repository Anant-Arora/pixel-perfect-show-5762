# ADR 0010 · Native Android client

P10 adopts Expo, React Native and strict TypeScript. The existing web view layer depends on the DOM and browser routing. Implementing native controls while retaining server contracts keeps monetary logic consistent and provides platform storage, document selection and lifecycle APIs. The decision adds a second UI test surface and SDK upgrade obligations. Kotlin remains available for future platform-specific requirements. Reassess the choice using release traces on low-memory devices before adding more native integrations.

Release builds embed Hermes bytecode. Keep demonstration fixtures outside the connected module graph. Separate package identifiers, temporary internal certificates and external release credentials limit accidental environment reuse. Keep all hosted changes and publication under separate approval.
