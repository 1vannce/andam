import { FieldBones, SectionBones, Skeleton, TitleBones } from "@/components/skeleton";

// The form of a new format while it loads.
export const FormBones = () => (
  <Skeleton>
    <TitleBones />
    <FieldBones />
    <SectionBones>
      <FieldBones tall />
    </SectionBones>
  </Skeleton>
);
